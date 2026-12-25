import "reflect-metadata";
import * as path from "path";
import * as dotenv from "dotenv";

// Load root microservice .env first (for shared DATABASE_URL / JWT_SECRET),
// then payment-service/.env so local Razorpay secrets always take precedence.
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });

import { NestFactory } from "@nestjs/core";
import { Logger, ValidationPipe } from "@nestjs/common";
import { MicroserviceOptions, Transport } from "@nestjs/microservices";
import { AppModule } from "./app.module";

async function bootstrap() {
  const logger = new Logger("PaymentServiceBootstrap");
  const app = await NestFactory.create(AppModule);

  const allowedOrigins = (
    process.env.CLIENT_ORIGINS ||
    "http://localhost:5173,http://localhost:3000,https://codecampus-eosin.vercel.app"
  )
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return cb(null, true);
      }
      return cb(null, false);
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    })
  );

  // Attach gRPC server for PaymentGrpcService
  const protoPath = path.resolve(__dirname, "../../shared/proto/payment_course.proto");
  const grpcUrl = process.env.PAYMENT_GRPC_URL || "0.0.0.0:50052";
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: "codecampus.billing",
      protoPath,
      url: grpcUrl,
      loader: {
        keepCase: true,
        longs: String,
        enums: String,
        defaults: true,
        oneofs: true,
      },
    },
  });

  await app.startAllMicroservices();

  const port = Number(process.env.PORT || 5013);
  await app.listen(port);
  logger.log(`HTTP + SSE server running on http://localhost:${port}`);
  logger.log(`gRPC server (PaymentGrpcService) listening on ${grpcUrl}`);
}

bootstrap().catch((err) => {
  console.error("[Payment Service] Fatal startup error:", err);
  process.exit(1);
});
