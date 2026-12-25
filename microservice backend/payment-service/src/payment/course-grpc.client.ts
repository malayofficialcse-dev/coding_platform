import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ClientGrpc } from "@nestjs/microservices";
import { Observable, firstValueFrom, timeout } from "rxjs";

export interface CourseInfoGrpcResponse {
  id: string;
  title: string;
  description: string;
  image: string;
  price: number;
  currency: string;
  topicsCount: number;
  found: boolean;
  error: string;
}

export interface EnrollAfterPaymentGrpcRequest {
  userId: string;
  courseId: string;
  accessDays: number;
  enrollmentNumber?: string;
  billNumber: string;
  paymentId: string;
}

export interface EnrollAfterPaymentGrpcResponse {
  success: boolean;
  enrollmentId: string;
  enrollmentNumber: string;
  expiresAt: string;
  message: string;
  error: string;
}

interface CourseEnrollmentGrpcContract {
  getCourseForCheckout(data: { courseId: string }): Observable<CourseInfoGrpcResponse>;
  enrollAfterPayment(
    data: EnrollAfterPaymentGrpcRequest
  ): Observable<EnrollAfterPaymentGrpcResponse>;
}

@Injectable()
export class CourseGrpcClientService implements OnModuleInit {
  private readonly logger = new Logger(CourseGrpcClientService.name);
  private courseService: CourseEnrollmentGrpcContract;

  constructor(@Inject("COURSE_GRPC_PACKAGE") private readonly client: ClientGrpc) {}

  onModuleInit() {
    this.courseService = this.client.getService<CourseEnrollmentGrpcContract>(
      "CourseEnrollmentGrpcService"
    );
    this.logger.log(
      `gRPC client ready -> CourseEnrollmentGrpcService (${process.env.COURSE_GRPC_URL || "localhost:50051"})`
    );
  }

  async getCourseForCheckout(courseId: string): Promise<CourseInfoGrpcResponse> {
    return firstValueFrom(this.courseService.getCourseForCheckout({ courseId }).pipe(timeout(10000)));
  }

  async enrollAfterPayment(
    payload: EnrollAfterPaymentGrpcRequest
  ): Promise<EnrollAfterPaymentGrpcResponse> {
    return firstValueFrom(this.courseService.enrollAfterPayment(payload).pipe(timeout(15000)));
  }
}
