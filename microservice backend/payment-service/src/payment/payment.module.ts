import { Module } from "@nestjs/common";
import { ClientsModule, Transport } from "@nestjs/microservices";
import * as path from "path";
import { PaymentController } from "./payment.controller";
import { PaymentService } from "./payment.service";
import { RazorpayService } from "./razorpay.service";
import { CourseGrpcClientService } from "./course-grpc.client";

const protoPath = path.resolve(__dirname, "../../../shared/proto/payment_course.proto");

@Module({
  imports: [
    ClientsModule.register([
      {
        name: "COURSE_GRPC_PACKAGE",
        transport: Transport.GRPC,
        options: {
          package: "codecampus.billing",
          protoPath,
          url: process.env.COURSE_GRPC_URL || "localhost:50051",
          loader: {
            keepCase: true,
            longs: String,
            enums: String,
            defaults: true,
            oneofs: true,
          },
        },
      },
    ]),
  ],
  controllers: [PaymentController],
  providers: [PaymentService, RazorpayService, CourseGrpcClientService],
  exports: [PaymentService],
})
export class PaymentModule {}
