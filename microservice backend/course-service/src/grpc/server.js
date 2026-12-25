import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import Course from "../models/Course.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROTO_PATH = path.resolve(__dirname, "../../../shared/proto/payment_course.proto");

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const billingProto = grpc.loadPackageDefinition(packageDefinition).codecampus.billing;

function mintServiceUserToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required to enroll user.");
  return jwt.sign(
    { userId: String(userId), id: String(userId), role: "student", tokenUse: "access" },
    secret,
    {
      algorithm: "HS256",
      issuer: "code-campus-auth",
      audience: "code-campus-api",
      expiresIn: "5m",
    }
  );
}

async function handleGetCourseForCheckout(call, callback) {
  try {
    const courseId = String(call.request?.courseId || "").trim();
    if (!courseId || !mongoose.Types.ObjectId.isValid(courseId)) {
      return callback(null, { found: false, error: `Invalid courseId: ${courseId}` });
    }
    const course = await Course.findById(courseId).lean();
    if (!course) {
      return callback(null, { found: false, error: "Course not found" });
    }
    return callback(null, {
      id: String(course._id),
      title: course.title || "",
      description: course.description || "",
      image: course.image || "",
      price: Number(course.price || 0),
      currency: (course.currency || "INR").toUpperCase(),
      topicsCount: Array.isArray(course.topics) ? course.topics.length : 0,
      found: true,
      error: "",
    });
  } catch (err) {
    console.error("[Course gRPC GetCourseForCheckout Error]:", err.message);
    return callback(null, { found: false, error: err.message });
  }
}

async function handleEnrollAfterPayment(call, callback) {
  try {
    const { userId, courseId, accessDays, enrollmentNumber, billNumber } = call.request || {};
    if (!userId || !courseId) {
      return callback(null, { success: false, error: "userId and courseId are required" });
    }

    const days = Math.max(1, Number(accessDays) || 90);
    const enrollmentBase = (
      process.env.ENROLLMENT_SERVICE_URL ||
      `http://localhost:${process.env.PORT || 5005}`
    ).replace(/\/+$/, "");

    const token = mintServiceUserToken(userId);
    const response = await fetch(`${enrollmentBase}/v1/enrollments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        courseId: String(courseId),
        days,
        enrollmentNumber: enrollmentNumber || undefined,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return callback(null, {
        success: false,
        error: data?.error || `Enrollment returned HTTP ${response.status}`,
      });
    }

    const enr = data.enrollment || data;
    console.log(
      `[Course gRPC] Enrolled user=${userId} course=${courseId} bill=${billNumber || "n/a"} enrNo=${data.enrollmentNumber || enr.enrollmentNumber}`
    );

    return callback(null, {
      success: true,
      enrollmentId: String(enr.id || enr._id || crypto.randomUUID()),
      enrollmentNumber: String(data.enrollmentNumber || enr.enrollmentNumber || ""),
      expiresAt: enr.expiresAt ? new Date(enr.expiresAt).toISOString() : "",
      message: data.message || "Enrolled successfully after payment",
      error: "",
    });
  } catch (err) {
    console.error("[Course gRPC EnrollAfterPayment Error]:", err.message);
    return callback(null, { success: false, error: err.message });
  }
}

export function startCourseGrpcServer() {
  const grpcPort = Number(process.env.COURSE_GRPC_PORT || 50051);
  const address = `0.0.0.0:${grpcPort}`;
  const server = new grpc.Server();

  server.addService(billingProto.CourseEnrollmentGrpcService.service, {
    GetCourseForCheckout: handleGetCourseForCheckout,
    EnrollAfterPayment: handleEnrollAfterPayment,
  });

  server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, boundPort) => {
    if (err) {
      console.error("[Course Service] gRPC server failed to bind:", err.message);
      return;
    }
    console.log(`[Course Service] gRPC server listening on 0.0.0.0:${boundPort}`);
  });

  return server;
}
