import React from "react";
import { FaCheckCircle, FaPrint, FaTimes, FaReceipt, FaArrowRight } from "react-icons/fa";

const formatCurrency = (amount, currency = "INR") => {
  const value = Number(amount || 0);
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
};

export default function PaymentBillModal({ bill, onClose, onContinue }) {
  if (!bill) return null;

  const issuedDate = bill.issuedAt || bill.paidAt || new Date().toISOString();
  const formattedDate = new Date(issuedDate).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.72)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        padding: 16,
      }}
    >
      <div
        className="cc-bill-modal"
        style={{
          background: "var(--cc-surface)",
          color: "var(--cc-text)",
          border: "1px solid var(--cc-border)",
          borderRadius: "var(--cc-radius)",
          width: "100%",
          maxWidth: 680,
          maxHeight: "92vh",
          overflowY: "auto",
          padding: 28,
          boxShadow: "var(--cc-shadow-md)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            borderBottom: "1px solid var(--cc-border)",
            paddingBottom: 16,
            marginBottom: 20,
          }}
        >
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                fontWeight: 700,
                color: "var(--cc-success, #16a34a)",
                marginBottom: 6,
              }}
            >
              <FaCheckCircle /> PAYMENT SUCCESSFUL
            </div>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
              <FaReceipt style={{ marginRight: 8, color: "var(--cc-primary)" }} />
              Tax Invoice / Bill
            </h2>
            <div style={{ fontSize: 12, color: "var(--cc-muted)", marginTop: 4 }}>
              {bill.issuer?.name || "Code Campus"} • {bill.issuer?.mode || "TEST MODE"}
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              style={{
                background: "var(--cc-surface-muted)",
                border: "1px solid var(--cc-border)",
                color: "var(--cc-text)",
                width: 34,
                height: 34,
                display: "grid",
                placeItems: "center",
              }}
            >
              <FaTimes />
            </button>
          )}
        </div>

        {/* Sequential Bill Meta */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
            background: "var(--cc-surface-muted)",
            border: "1px solid var(--cc-border)",
            borderRadius: "var(--cc-radius)",
            padding: 14,
            marginBottom: 18,
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: "var(--cc-muted)", textTransform: "uppercase" }}>
              Bill Number
            </div>
            <div style={{ fontFamily: "monospace", fontWeight: 800, fontSize: 15, color: "var(--cc-primary)" }}>
              {bill.billNumber}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: "var(--cc-muted)", textTransform: "uppercase" }}>
              Issued Date
            </div>
            <div style={{ fontWeight: 600, fontSize: 13 }}>{formattedDate}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: "var(--cc-muted)", textTransform: "uppercase" }}>
              Enrollment ID
            </div>
            <div style={{ fontFamily: "monospace", fontWeight: 700, fontSize: 13 }}>
              {bill.student?.enrollmentNumber || "Assigned"}
            </div>
          </div>
        </div>

        {/* Student & Payment Details */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
            marginBottom: 18,
          }}
        >
          <div style={{ border: "1px solid var(--cc-border)", padding: 14, borderRadius: "var(--cc-radius)" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--cc-muted)", marginBottom: 6 }}>
              BILLED TO (STUDENT)
            </div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{bill.student?.name || "Student"}</div>
            <div style={{ fontSize: 12.5, color: "var(--cc-muted)" }}>{bill.student?.email}</div>
            {bill.student?.username && (
              <div style={{ fontSize: 12, color: "var(--cc-muted)" }}>@{bill.student.username}</div>
            )}
          </div>
          <div style={{ border: "1px solid var(--cc-border)", padding: 14, borderRadius: "var(--cc-radius)" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--cc-muted)", marginBottom: 6 }}>
              PAYMENT REFERENCE
            </div>
            <div style={{ fontSize: 12 }}>
              <strong>Payment ID:</strong>{" "}
              <span style={{ fontFamily: "monospace" }}>{bill.payment?.razorpayPaymentId}</span>
            </div>
            <div style={{ fontSize: 12, marginTop: 3 }}>
              <strong>Order ID:</strong>{" "}
              <span style={{ fontFamily: "monospace" }}>{bill.payment?.razorpayOrderId}</span>
            </div>
            <div style={{ fontSize: 12, marginTop: 3 }}>
              <strong>Method:</strong> {String(bill.payment?.method || "razorpay").toUpperCase()}
            </div>
          </div>
        </div>

        {/* Course Line Item Table */}
        <div style={{ border: "1px solid var(--cc-border)", borderRadius: "var(--cc-radius)", overflow: "hidden", marginBottom: 20 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead style={{ background: "var(--cc-surface-muted)" }}>
              <tr>
                <th style={{ textAlign: "left", padding: "10px 12px", borderBottom: "1px solid var(--cc-border)" }}>
                  Course Details
                </th>
                <th style={{ textAlign: "center", padding: "10px 12px", borderBottom: "1px solid var(--cc-border)" }}>
                  Access
                </th>
                <th style={{ textAlign: "right", padding: "10px 12px", borderBottom: "1px solid var(--cc-border)" }}>
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: "12px", borderBottom: "1px solid var(--cc-border)" }}>
                  <div style={{ fontWeight: 700 }}>{bill.course?.title}</div>
                  {bill.course?.description && (
                    <div style={{ fontSize: 12, color: "var(--cc-muted)", marginTop: 2 }}>
                      {String(bill.course.description).slice(0, 120)}
                    </div>
                  )}
                </td>
                <td style={{ padding: "12px", textAlign: "center", borderBottom: "1px solid var(--cc-border)" }}>
                  {bill.course?.accessDays || 90} days
                </td>
                <td style={{ padding: "12px", textAlign: "right", borderBottom: "1px solid var(--cc-border)" }}>
                  {formatCurrency(bill.payment?.subtotal, bill.payment?.currency)}
                </td>
              </tr>
              <tr>
                <td colSpan={2} style={{ padding: "8px 12px", textAlign: "right", color: "var(--cc-muted)" }}>
                  GST ({bill.payment?.gstRate ?? 18}%)
                </td>
                <td style={{ padding: "8px 12px", textAlign: "right" }}>
                  {formatCurrency(bill.payment?.gstAmount, bill.payment?.currency)}
                </td>
              </tr>
              <tr style={{ background: "var(--cc-surface-muted)", fontWeight: 800, fontSize: 15 }}>
                <td colSpan={2} style={{ padding: "12px", textAlign: "right" }}>
                  Total Paid
                </td>
                <td style={{ padding: "12px", textAlign: "right", color: "var(--cc-primary)" }}>
                  {formatCurrency(bill.payment?.totalAmount, bill.payment?.currency)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={handlePrint}
            className="btn btn-outline-secondary d-inline-flex align-items-center gap-2"
          >
            <FaPrint /> Print / Save PDF
          </button>
          {onContinue && (
            <button
              type="button"
              onClick={onContinue}
              className="btn btn-primary d-inline-flex align-items-center gap-2"
            >
              Go to Course <FaArrowRight />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
