import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import Razorpay from "razorpay";
import * as crypto from "crypto";

@Injectable()
export class RazorpayService {
  private readonly logger = new Logger(RazorpayService.name);
  private client: Razorpay | null = null;

  private getClient(): Razorpay {
    const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
    if (!keyId || !keySecret) {
      throw new ServiceUnavailableException(
        "Razorpay API keys are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in payment-service/.env."
      );
    }
    if (!this.client) {
      this.client = new Razorpay({ key_id: keyId, key_secret: keySecret });
      this.logger.log(`Razorpay client initialized (${keyId.startsWith("rzp_test_") ? "TEST MODE" : "LIVE MODE"})`);
    }
    return this.client;
  }

  getPublicKeyId(): string {
    const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
    if (!keyId) {
      throw new ServiceUnavailableException(
        "RAZORPAY_KEY_ID is not configured in payment-service/.env."
      );
    }
    return keyId;
  }

  async createOrder(params: {
    amountPaise: number;
    currency: string;
    receipt: string;
    notes?: Record<string, string>;
  }) {
    const client = this.getClient();
    return client.orders.create({
      amount: params.amountPaise,
      currency: params.currency || "INR",
      receipt: params.receipt,
      notes: params.notes || {},
    });
  }

  async fetchPaymentDetails(paymentId: string): Promise<any> {
    try {
      const client = this.getClient();
      return await client.payments.fetch(paymentId);
    } catch (err: any) {
      this.logger.warn(`Could not fetch Razorpay payment metadata for ${paymentId}: ${err.message}`);
      return null;
    }
  }

  verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
    if (!keySecret) {
      throw new ServiceUnavailableException(
        "RAZORPAY_KEY_SECRET is not configured in payment-service/.env."
      );
    }
    const body = `${orderId}|${paymentId}`;
    const expected = crypto.createHmac("sha256", keySecret).update(body).digest("hex");
    try {
      return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(signature, "utf8"));
    } catch {
      return false;
    }
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const secret = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
    if (!secret || !signature) return false;
    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    try {
      return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(signature, "utf8"));
    } catch {
      return false;
    }
  }
}
