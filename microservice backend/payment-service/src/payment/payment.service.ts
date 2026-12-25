import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Observable, Subject } from "rxjs";
import { MessageEvent } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { RazorpayService } from "./razorpay.service";
import { CourseGrpcClientService } from "./course-grpc.client";
import { AuthUser } from "../common/jwt.guard";
import { CreateOrderDto } from "./dto/create-order.dto";
import { VerifyPaymentDto } from "./dto/verify-payment.dto";

export interface PaymentStreamPayload {
  event: "order.created" | "payment.verified" | "bill.generated" | "payment.failed";
  timestamp: string;
  data: Record<string, any>;
}

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private readonly eventStream$ = new Subject<PaymentStreamPayload>();

  constructor(
    private readonly db: DatabaseService,
    private readonly razorpay: RazorpayService,
    private readonly courseGrpc: CourseGrpcClientService
  ) {}

  getStream(): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      const sub = this.eventStream$.subscribe({
        next: (payload) => subscriber.next({ data: payload, type: payload.event }),
        error: (err) => subscriber.error(err),
      });
      return () => sub.unsubscribe();
    });
  }

  private emit(event: PaymentStreamPayload["event"], data: Record<string, any>) {
    this.eventStream$.next({
      event,
      timestamp: new Date().toISOString(),
      data,
    });
  }

  private getGstRate(): number {
    const rate = Number(process.env.PAYMENT_GST_RATE ?? 18);
    return Number.isFinite(rate) && rate >= 0 ? rate : 18;
  }

  private formatBillRow(row: any) {
    if (!row) return null;
    if (row.bill_snapshot && typeof row.bill_snapshot === "object") {
      return {
        id: row.id,
        billNumber: row.bill_number,
        status: row.status,
        paidAt: row.paid_at,
        createdAt: row.created_at,
        ...row.bill_snapshot,
      };
    }
    return {
      id: row.id,
      billNumber: row.bill_number,
      status: row.status,
      student: {
        userId: row.user_id,
        name: row.student_name,
        email: row.student_email,
        username: row.student_username,
        enrollmentNumber: row.enrollment_number,
      },
      course: {
        courseId: row.course_id,
        title: row.course_title,
        description: row.course_description,
        accessDays: row.access_days,
        enrollmentId: row.enrollment_id,
      },
      payment: {
        razorpayOrderId: row.razorpay_order_id,
        razorpayPaymentId: row.razorpay_payment_id,
        method: row.payment_method,
        currency: row.currency,
        subtotal: Number(row.subtotal),
        gstRate: Number(row.gst_rate),
        gstAmount: Number(row.gst_amount),
        totalAmount: Number(row.total_amount),
        amountPaise: Number(row.amount_paise),
      },
      paidAt: row.paid_at,
      createdAt: row.created_at,
    };
  }

  /**
   * Step 1: Fetch authoritative course price via gRPC, compute GST, create Razorpay order,
   * store pending payment record, and broadcast order.created over SSE.
   */
  async createOrder(user: AuthUser, dto: CreateOrderDto) {
    let course;
    try {
      course = await this.courseGrpc.getCourseForCheckout(dto.courseId);
    } catch (err: any) {
      this.logger.error(`gRPC GetCourseForCheckout failed: ${err.message}`);
      throw new ServiceUnavailableException(
        "Unable to fetch course details via gRPC from course-service."
      );
    }

    if (!course?.found) {
      throw new NotFoundException(course?.error || "Course not found.");
    }

    const subtotal = Number(course.price || 0);
    if (subtotal <= 0) {
      throw new BadRequestException(
        "This course is currently free. Use /v1/enrollments directly."
      );
    }

    const currency = (course.currency || "INR").toUpperCase();
    const gstRate = this.getGstRate();
    const gstAmount = Number(((subtotal * gstRate) / 100).toFixed(2));
    const totalAmount = Number((subtotal + gstAmount).toFixed(2));
    const amountPaise = Math.round(totalAmount * 100);
    const accessDays = dto.days || 90;

    const receipt = `rcpt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const rzpOrder = await this.razorpay.createOrder({
      amountPaise,
      currency,
      receipt,
      notes: {
        courseId: course.id,
        courseTitle: course.title.slice(0, 100),
        userId: user.id,
        studentEmail: user.email,
      },
    });

    const { rows } = await this.db.query(
      `
      INSERT INTO payments (
        razorpay_order_id, user_id, student_name, student_email, student_username,
        course_id, course_title, course_description, access_days, enrollment_number,
        subtotal, gst_rate, gst_amount, total_amount, amount_paise, currency, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'created')
      RETURNING *
      `,
      [
        rzpOrder.id,
        user.id,
        user.name,
        user.email,
        user.username,
        course.id,
        course.title,
        course.description || "",
        accessDays,
        dto.enrollmentNumber?.trim().toUpperCase() || null,
        subtotal,
        gstRate,
        gstAmount,
        totalAmount,
        amountPaise,
        currency,
      ]
    );

    this.emit("order.created", {
      paymentRecordId: rows[0].id,
      orderId: rzpOrder.id,
      userId: user.id,
      courseId: course.id,
      courseTitle: course.title,
      totalAmount,
      currency,
    });

    return {
      keyId: this.razorpay.getPublicKeyId(),
      orderId: rzpOrder.id,
      amount: amountPaise,
      currency,
      subtotal,
      gstRate,
      gstAmount,
      totalAmount,
      accessDays,
      course: {
        id: course.id,
        title: course.title,
        description: course.description,
        image: course.image,
      },
      student: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  }

  /**
   * Step 2: Verify Razorpay HMAC signature, atomically generate sequential bill number
   * (CC-INV-YYYY-000001), enroll student via gRPC to course-service, save full immutable bill,
   * and emit live SSE events.
   */
  async verifyPaymentAndGenerateBill(user: AuthUser, dto: VerifyPaymentDto) {
    const isValid = this.razorpay.verifyPaymentSignature(
      dto.razorpay_order_id,
      dto.razorpay_payment_id,
      dto.razorpay_signature
    );

    if (!isValid) {
      await this.db.query(
        `UPDATE payments SET status = 'failed', failure_reason = 'Invalid Razorpay signature', updated_at = now() WHERE razorpay_order_id = $1 AND user_id = $2`,
        [dto.razorpay_order_id, user.id]
      );
      this.emit("payment.failed", {
        orderId: dto.razorpay_order_id,
        userId: user.id,
        reason: "Invalid Razorpay signature",
      });
      throw new BadRequestException("Payment signature verification failed.");
    }

    // Fetch existing order record
    const existingRes = await this.db.query(
      `SELECT * FROM payments WHERE razorpay_order_id = $1`,
      [dto.razorpay_order_id]
    );
    const record = existingRes.rows[0];
    if (!record) {
      throw new NotFoundException("Payment order not found.");
    }
    if (String(record.user_id) !== String(user.id) && !["admin", "super_admin"].includes(user.role)) {
      throw new ForbiddenException("This payment order does not belong to your account.");
    }

    // Idempotency: if already paid & bill generated, return the existing bill
    if (record.status === "paid" && record.bill_number) {
      return {
        success: true,
        alreadyProcessed: true,
        bill: this.formatBillRow(record),
      };
    }

    const rzpPaymentMeta = await this.razorpay.fetchPaymentDetails(dto.razorpay_payment_id);
    const paymentMethod = rzpPaymentMeta?.method || "razorpay";

    // Atomically assign strictly sequential bill number and mark paid
    const paidRow = await this.db.withTransaction(async (client) => {
      const locked = await client.query(
        `SELECT * FROM payments WHERE razorpay_order_id = $1 FOR UPDATE`,
        [dto.razorpay_order_id]
      );
      const current = locked.rows[0];
      if (current.status === "paid" && current.bill_number) {
        return current;
      }

      const billNumber = await this.db.nextSequentialBillNumber(client);
      const paidAt = new Date();

      const updated = await client.query(
        `
        UPDATE payments
        SET
          bill_number = $1,
          razorpay_payment_id = $2,
          razorpay_signature = $3,
          payment_method = $4,
          status = 'paid',
          paid_at = $5,
          updated_at = now()
        WHERE id = $6
        RETURNING *
        `,
        [billNumber, dto.razorpay_payment_id, dto.razorpay_signature, paymentMethod, paidAt, current.id]
      );
      return updated.rows[0];
    });

    this.emit("payment.verified", {
      orderId: paidRow.razorpay_order_id,
      paymentId: paidRow.razorpay_payment_id,
      billNumber: paidRow.bill_number,
      userId: user.id,
      courseId: paidRow.course_id,
    });

    // Enroll student inside course-service via gRPC
    let enrollmentResult: any = null;
    try {
      enrollmentResult = await this.courseGrpc.enrollAfterPayment({
        userId: String(paidRow.user_id),
        courseId: String(paidRow.course_id),
        accessDays: Number(paidRow.access_days || 90),
        enrollmentNumber: dto.enrollmentNumber?.trim().toUpperCase() || paidRow.enrollment_number || "",
        billNumber: paidRow.bill_number,
        paymentId: paidRow.razorpay_payment_id,
      });
    } catch (err: any) {
      this.logger.error(
        `gRPC EnrollAfterPayment failed for bill ${paidRow.bill_number}: ${err.message}`
      );
    }

    const billSnapshot = {
      billNumber: paidRow.bill_number,
      issuedAt: paidRow.paid_at || new Date().toISOString(),
      issuer: {
        name: "Code Campus",
        tagline: "Online Learning & Coding Platform",
        mode: this.razorpay.getPublicKeyId().startsWith("rzp_test_") ? "TEST MODE" : "LIVE",
      },
      student: {
        userId: paidRow.user_id,
        name: paidRow.student_name,
        email: paidRow.student_email,
        username: paidRow.student_username,
        enrollmentNumber: enrollmentResult?.enrollmentNumber || paidRow.enrollment_number || null,
      },
      course: {
        courseId: paidRow.course_id,
        title: paidRow.course_title,
        description: paidRow.course_description,
        accessDays: Number(paidRow.access_days || 90),
        enrollmentId: enrollmentResult?.enrollmentId || null,
        expiresAt: enrollmentResult?.expiresAt || null,
      },
      payment: {
        razorpayOrderId: paidRow.razorpay_order_id,
        razorpayPaymentId: paidRow.razorpay_payment_id,
        method: paymentMethod,
        currency: paidRow.currency,
        subtotal: Number(paidRow.subtotal),
        gstRate: Number(paidRow.gst_rate),
        gstAmount: Number(paidRow.gst_amount),
        totalAmount: Number(paidRow.total_amount),
        amountPaise: Number(paidRow.amount_paise),
        status: "paid",
      },
    };

    const finalRes = await this.db.query(
      `
      UPDATE payments
      SET
        enrollment_id = $1,
        enrollment_number = $2,
        bill_snapshot = $3::jsonb,
        updated_at = now()
      WHERE id = $4
      RETURNING *
      `,
      [
        enrollmentResult?.enrollmentId || null,
        enrollmentResult?.enrollmentNumber || paidRow.enrollment_number || null,
        JSON.stringify(billSnapshot),
        paidRow.id,
      ]
    );

    const formattedBill = this.formatBillRow(finalRes.rows[0]);
    this.emit("bill.generated", {
      billNumber: formattedBill.billNumber,
      userId: user.id,
      courseId: paidRow.course_id,
      courseTitle: paidRow.course_title,
      totalAmount: Number(paidRow.total_amount),
      currency: paidRow.currency,
      enrollmentNumber: billSnapshot.student.enrollmentNumber,
    });

    return {
      success: true,
      enrolled: Boolean(enrollmentResult?.success),
      enrollmentError: enrollmentResult?.success ? null : enrollmentResult?.error || null,
      bill: formattedBill,
    };
  }

  async getMyPayments(userId: string) {
    const { rows } = await this.db.query(
      `SELECT * FROM payments WHERE user_id = $1 ORDER BY created_at DESC`,
      [String(userId)]
    );
    return rows.map((row) => this.formatBillRow(row));
  }

  async getBillByNumber(billNumber: string, user?: AuthUser) {
    const num = String(billNumber || "").trim().toUpperCase();
    const { rows } = await this.db.query(`SELECT * FROM payments WHERE bill_number = $1`, [num]);
    const row = rows[0];
    if (!row) {
      throw new NotFoundException(`Bill ${num} not found.`);
    }
    if (
      user &&
      String(row.user_id) !== String(user.id) &&
      !["admin", "super_admin"].includes(user.role)
    ) {
      throw new ForbiddenException("You can only view your own bills.");
    }
    return this.formatBillRow(row);
  }

  async getAllPaymentsForAdmin(limit = 100) {
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
    const { rows } = await this.db.query(
      `SELECT * FROM payments ORDER BY created_at DESC LIMIT $1`,
      [safeLimit]
    );
    return rows.map((row) => this.formatBillRow(row));
  }

  /**
   * gRPC helper response mapper
   */
  async getBillForGrpc(billNumber: string) {
    const num = String(billNumber || "").trim().toUpperCase();
    const { rows } = await this.db.query(`SELECT * FROM payments WHERE bill_number = $1`, [num]);
    const r = rows[0];
    if (!r) return { found: false };
    return {
      found: true,
      id: r.id,
      billNumber: r.bill_number || "",
      userId: r.user_id,
      studentName: r.student_name,
      studentEmail: r.student_email,
      courseId: r.course_id,
      courseTitle: r.course_title,
      subtotal: Number(r.subtotal),
      gstAmount: Number(r.gst_amount),
      totalAmount: Number(r.total_amount),
      currency: r.currency,
      status: r.status,
      razorpayOrderId: r.razorpay_order_id,
      razorpayPaymentId: r.razorpay_payment_id || "",
      enrollmentNumber: r.enrollment_number || "",
      paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : "",
    };
  }

  async getUserPaymentsForGrpc(userId: string) {
    const { rows } = await this.db.query(
      `SELECT * FROM payments WHERE user_id = $1 ORDER BY created_at DESC`,
      [String(userId)]
    );
    return {
      payments: rows.map((r) => ({
        found: true,
        id: r.id,
        billNumber: r.bill_number || "",
        userId: r.user_id,
        studentName: r.student_name,
        studentEmail: r.student_email,
        courseId: r.course_id,
        courseTitle: r.course_title,
        subtotal: Number(r.subtotal),
        gstAmount: Number(r.gst_amount),
        totalAmount: Number(r.total_amount),
        currency: r.currency,
        status: r.status,
        razorpayOrderId: r.razorpay_order_id,
        razorpayPaymentId: r.razorpay_payment_id || "",
        enrollmentNumber: r.enrollment_number || "",
        paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : "",
      })),
    };
  }
}
