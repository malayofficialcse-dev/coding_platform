import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  MessageEvent,
  Param,
  Post,
  Query,
  Sse,
  UseGuards,
} from "@nestjs/common";
import { GrpcMethod } from "@nestjs/microservices";
import { Observable } from "rxjs";
import { PaymentService } from "./payment.service";
import { JwtAuthGuard, AuthUser } from "../common/jwt.guard";
import { CurrentUser } from "../common/current-user.decorator";
import { CreateOrderDto } from "./dto/create-order.dto";
import { VerifyPaymentDto } from "./dto/verify-payment.dto";

@Controller(["v1/payments", "api/payments"])
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Get("health")
  health() {
    return {
      service: "Payment & Billing Service (NestJS + Razorpay + gRPC)",
      status: "UP",
      port: Number(process.env.PORT || 5013),
    };
  }

  /**
   * Concurrent real-time data stream (Server-Sent Events)
   * Emits order.created, payment.verified, bill.generated, payment.failed
   */
  @Sse("stream")
  stream(): Observable<MessageEvent> {
    return this.paymentService.getStream();
  }

  @Post("create-order")
  @UseGuards(JwtAuthGuard)
  createOrder(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.paymentService.createOrder(user, dto);
  }

  @Post("verify")
  @UseGuards(JwtAuthGuard)
  verifyPayment(@CurrentUser() user: AuthUser, @Body() dto: VerifyPaymentDto) {
    return this.paymentService.verifyPaymentAndGenerateBill(user, dto);
  }

  @Get("my")
  @UseGuards(JwtAuthGuard)
  getMyPayments(@CurrentUser() user: AuthUser) {
    return this.paymentService.getMyPayments(user.id);
  }

  @Get("bills/:billNumber")
  @UseGuards(JwtAuthGuard)
  getBill(@CurrentUser() user: AuthUser, @Param("billNumber") billNumber: string) {
    return this.paymentService.getBillByNumber(billNumber, user);
  }

  @Get("admin/all")
  @UseGuards(JwtAuthGuard)
  getAdminPayments(@CurrentUser() user: AuthUser, @Query("limit") limit?: string) {
    if (!["admin", "super_admin"].includes(user.role)) {
      throw new ForbiddenException("Admin privileges required.");
    }
    return this.paymentService.getAllPaymentsForAdmin(Number(limit));
  }

  // ── gRPC Server Endpoints (PaymentGrpcService) ─────────────────────────────
  @GrpcMethod("PaymentGrpcService", "GetBillByNumber")
  grpcGetBill(data: { billNumber: string }) {
    return this.paymentService.getBillForGrpc(data.billNumber);
  }

  @GrpcMethod("PaymentGrpcService", "GetUserPayments")
  grpcGetUserPayments(data: { userId: string }) {
    return this.paymentService.getUserPaymentsForGrpc(data.userId);
  }
}
