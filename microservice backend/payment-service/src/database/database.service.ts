import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Pool, PoolClient, QueryResult } from "pg";

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: Pool;
  private schema: string;

  async onModuleInit() {
    const rawUrl = (
      process.env.PAYMENT_DATABASE_URL ||
      process.env.DATABASE_URL ||
      "postgresql://postgres:malay21@127.0.0.1:5432/payment_db"
    )
      .replace(/^"|"$/g, "")
      .trim();

    this.schema = (process.env.PAYMENT_DB_SCHEMA || "payment_schema").trim();
    const isNeon = rawUrl.includes("neon.tech");

    this.pool = new Pool({
      connectionString: rawUrl,
      ssl: isNeon ? { rejectUnauthorized: false } : undefined,
      max: Number(process.env.PAYMENT_DB_POOL_MAX || 15),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    });

    this.pool.on("connect", (client) => {
      client.query(`SET search_path TO ${this.schema}, public`).catch(() => {});
    });

    await this.initializeSchema();
    this.logger.log(
      `PostgreSQL connected (${isNeon ? "Neon" : "Local"}) — schema '${this.schema}' ready`
    );
  }

  async onModuleDestroy() {
    if (this.pool) {
      await this.pool.end();
    }
  }

  async query<T = any>(text: string, params?: any[]): Promise<QueryResult<T>> {
    const client = await this.pool.connect();
    try {
      await client.query(`SET search_path TO ${this.schema}, public`);
      return await client.query<T>(text, params);
    } finally {
      client.release();
    }
  }

  async withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query(`SET search_path TO ${this.schema}, public`);
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Concurrency-safe strictly sequential invoice number generator.
   * Format: CC-INV-YYYY-000001
   */
  async nextSequentialBillNumber(client: PoolClient, year = new Date().getFullYear()): Promise<string> {
    const { rows } = await client.query<{ last_seq: number }>(
      `
      INSERT INTO invoice_counters (year, last_seq)
      VALUES ($1, 1)
      ON CONFLICT (year)
      DO UPDATE SET last_seq = invoice_counters.last_seq + 1
      RETURNING last_seq
      `,
      [year]
    );
    const seq = String(rows[0].last_seq).padStart(6, "0");
    return `CC-INV-${year}-${seq}`;
  }

  private async initializeSchema() {
    const client = await this.pool.connect();
    try {
      await client.query(`CREATE SCHEMA IF NOT EXISTS ${this.schema}`);
      await client.query(`SET search_path TO ${this.schema}, public`);
      await client.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);

      await client.query(`
        CREATE TABLE IF NOT EXISTS invoice_counters (
          year INT PRIMARY KEY,
          last_seq INT NOT NULL DEFAULT 0,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS payments (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          bill_number VARCHAR(64) UNIQUE,
          razorpay_order_id VARCHAR(128) NOT NULL UNIQUE,
          razorpay_payment_id VARCHAR(128) UNIQUE,
          razorpay_signature VARCHAR(256),
          user_id VARCHAR(128) NOT NULL,
          student_name VARCHAR(255) NOT NULL DEFAULT '',
          student_email VARCHAR(255) NOT NULL DEFAULT '',
          student_username VARCHAR(255) NOT NULL DEFAULT '',
          course_id VARCHAR(128) NOT NULL,
          course_title VARCHAR(500) NOT NULL DEFAULT '',
          course_description TEXT NOT NULL DEFAULT '',
          access_days INT NOT NULL DEFAULT 90,
          enrollment_id VARCHAR(128),
          enrollment_number VARCHAR(128),
          subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
          gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
          gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
          total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
          amount_paise BIGINT NOT NULL DEFAULT 0,
          currency VARCHAR(10) NOT NULL DEFAULT 'INR',
          status VARCHAR(32) NOT NULL DEFAULT 'created'
            CHECK (status IN ('created', 'paid', 'failed', 'refunded')),
          payment_method VARCHAR(64),
          bill_snapshot JSONB,
          failure_reason TEXT,
          paid_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS payments_user_created_idx ON payments (user_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS payments_course_idx ON payments (course_id);
        CREATE INDEX IF NOT EXISTS payments_status_idx ON payments (status);
        CREATE INDEX IF NOT EXISTS payments_bill_number_idx ON payments (bill_number);
      `);
    } finally {
      client.release();
    }
  }
}
