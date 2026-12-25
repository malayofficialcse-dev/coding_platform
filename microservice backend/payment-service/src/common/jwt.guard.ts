import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import * as jwt from "jsonwebtoken";

export interface AuthUser {
  id: string;
  _id: string;
  role: string;
  email: string;
  name: string;
  username: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const header = req.headers?.authorization || "";
    const match = typeof header === "string" ? header.match(/^Bearer\s+(\S+)$/i) : null;
    if (!match) {
      throw new UnauthorizedException("Access denied. No token provided.");
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 64) {
      throw new UnauthorizedException("JWT_SECRET is not properly configured on payment-service.");
    }

    try {
      const payload = jwt.verify(match[1], secret, {
        algorithms: ["HS256"],
        issuer: "code-campus-auth",
        audience: "code-campus-api",
      }) as Record<string, any>;

      if (payload.tokenUse !== "access") {
        throw new Error("Invalid access token.");
      }

      const id = String(payload.userId || payload.id || "");
      req.user = {
        id,
        _id: id,
        role: payload.role || "student",
        email: payload.email || "",
        name: payload.name || payload.username || "Student",
        username: payload.username || "",
      } satisfies AuthUser;

      return true;
    } catch {
      throw new UnauthorizedException("Invalid or expired token.");
    }
  }
}
