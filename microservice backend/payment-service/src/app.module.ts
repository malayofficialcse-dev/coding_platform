import { Controller, Get, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import * as path from "path";
import { DatabaseModule } from "./database/database.module";
import { PaymentModule } from "./payment/payment.module";

@Controller()
class HealthController {
  @Get("health")
  health() {
    return {
      service: "Payment & Billing Service (NestJS + Razorpay + gRPC)",
      status: "UP",
      port: Number(process.env.PORT || 5013),
    };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        path.resolve(__dirname, "../../.env"),
        path.resolve(__dirname, "../.env"),
        ".env",
      ],
    }),
    DatabaseModule,
    PaymentModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
