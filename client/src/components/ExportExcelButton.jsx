import React from "react";
import { FaFileExcel } from "react-icons/fa";

export default function ExportExcelButton({
  onClick,
  loading = false,
  disabled = false,
  label = "Export to Excel",
  size = "md",
  variant = "success",
  className = "",
  style = {},
  title = "Export data to Excel spreadsheet",
}) {
  const sizeClasses = {
    sm: "btn-sm py-1 px-2 fs-7",
    md: "py-2 px-3",
    lg: "btn-lg py-2 px-4",
  };

  const isDarkTheme = variant === "dark-excel";

  const defaultBtnStyle = isDarkTheme
    ? {
        background: "var(--cc-surface)",
        color: "var(--cc-text)",
        border: "1px solid var(--cc-border)",
        fontWeight: "600",
        borderRadius: "4px",
        transition: "all 0.2s ease-in-out",
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        cursor: disabled || loading ? "not-allowed" : "pointer",
        ...style,
      }
    : {
        fontWeight: "600",
        borderRadius: "4px",
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        
        ...style,
      };

  const btnClass = isDarkTheme
    ? `btn ${sizeClasses[size] || ""} ${className}`
    : `btn btn-outline-secondary ${sizeClasses[size] || ""} ${className}`;

  return (
    <button
      type="button"
      className={btnClass}
      style={defaultBtnStyle}
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
    >
      {loading ? (
        <span
          className="spinner-border spinner-border-sm"
          role="status"
          aria-hidden="true"
        />
      ) : (
        <FaFileExcel style={{ fontSize: size === "sm" ? "14px" : "16px" }} />
      )}
      <span>{loading ? "Exporting…" : label}</span>
    </button>
  );
}
