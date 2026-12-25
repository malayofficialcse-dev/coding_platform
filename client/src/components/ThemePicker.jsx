import React, { useEffect, useMemo, useRef, useState } from "react";
import { FaCheck, FaChevronDown, FaPalette, FaSearch, FaTimes } from "react-icons/fa";
import { useTheme } from "../contexts/ThemeContext";
import "./ThemePicker.css";

export default function ThemePicker({ variant = "popover", onSelect }) {
  const { theme, setTheme, themes, currentTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open || variant !== "popover") return;
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, variant]);

  const filteredThemes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return themes.filter((item) => {
      if (filter !== "all" && item.scheme !== filter) return false;
      if (!q) return true;
      return item.label.toLowerCase().includes(q) || item.id.toLowerCase().includes(q);
    });
  }, [themes, query, filter]);

  const lightCount = useMemo(() => themes.filter((t) => t.scheme === "light").length, [themes]);
  const darkCount = useMemo(() => themes.filter((t) => t.scheme === "dark").length, [themes]);

  const handleChoose = (id) => {
    setTheme(id);
    if (variant === "popover") setOpen(false);
    onSelect?.(id);
  };

  const renderPanelContent = () => (
    <>
      <div className="cc-theme-picker-head">
        <div>
          <strong className="cc-theme-picker-title">Theme Store</strong>
          <span className="cc-theme-picker-sub">{themes.length} DaisyUI themes</span>
        </div>
        {variant === "popover" && (
          <button
            type="button"
            className="cc-theme-picker-close"
            onClick={() => setOpen(false)}
            aria-label="Close theme picker"
          >
            <FaTimes size={12} />
          </button>
        )}
      </div>

      <div className="cc-theme-picker-search">
        <FaSearch size={12} className="cc-theme-search-icon" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search themes (e.g. dracula, synthwave)..."
          aria-label="Search DaisyUI themes"
        />
        {query && (
          <button
            type="button"
            className="cc-theme-search-clear"
            onClick={() => setQuery("")}
            aria-label="Clear search"
          >
            <FaTimes size={10} />
          </button>
        )}
      </div>

      <div className="cc-theme-picker-tabs" role="tablist">
        <button
          type="button"
          className={filter === "all" ? "active" : ""}
          onClick={() => setFilter("all")}
        >
          All ({themes.length})
        </button>
        <button
          type="button"
          className={filter === "light" ? "active" : ""}
          onClick={() => setFilter("light")}
        >
          Light ({lightCount})
        </button>
        <button
          type="button"
          className={filter === "dark" ? "active" : ""}
          onClick={() => setFilter("dark")}
        >
          Dark ({darkCount})
        </button>
      </div>

      <div className="cc-theme-picker-grid" role="listbox" aria-label="DaisyUI Themes">
        {filteredThemes.length === 0 ? (
          <div className="cc-theme-picker-empty">No themes match &ldquo;{query}&rdquo;</div>
        ) : (
          filteredThemes.map((item) => {
            const active = item.id === theme;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={active}
                className={`cc-theme-card ${active ? "active" : ""}`}
                onClick={() => handleChoose(item.id)}
                style={{
                  backgroundColor: item.base100,
                  color: item.baseContent,
                  borderColor: active ? item.primary : item.base300,
                }}
              >
                <span className="cc-theme-card-top">
                  <span className="cc-theme-card-name">{item.label}</span>
                  {active && (
                    <span
                      className="cc-theme-card-check"
                      style={{ backgroundColor: item.primary, color: item.primaryContent }}
                    >
                      <FaCheck size={9} />
                    </span>
                  )}
                </span>
                <span className="cc-theme-card-swatches" aria-hidden="true">
                  <span style={{ backgroundColor: item.primary }} />
                  <span style={{ backgroundColor: item.secondary }} />
                  <span style={{ backgroundColor: item.accent }} />
                  <span style={{ backgroundColor: item.neutral }} />
                </span>
              </button>
            );
          })
        )}
      </div>
    </>
  );

  if (variant === "drawer") {
    return (
      <div className="cc-theme-drawer">
        <button
          type="button"
          className="nav-link d-flex align-items-center justify-content-between gap-2 py-2 w-100 border-0 bg-transparent text-start"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <span className="d-flex align-items-center gap-2">
            <FaPalette /> Theme: <strong>{currentTheme.label}</strong>
          </span>
          <FaChevronDown
            size={12}
            style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 160ms ease" }}
          />
        </button>
        {open && <div className="cc-theme-drawer-panel">{renderPanelContent()}</div>}
      </div>
    );
  }

  return (
    <div className="cc-theme-picker" ref={containerRef}>
      <button
        type="button"
        className="cc-theme-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`Theme: ${currentTheme.label} — click to browse all ${themes.length} DaisyUI themes`}
      >
        <FaPalette size={14} />
        <span className="cc-theme-trigger-dots" aria-hidden="true">
          <span style={{ backgroundColor: currentTheme.primary }} />
          <span style={{ backgroundColor: currentTheme.secondary }} />
          <span style={{ backgroundColor: currentTheme.accent }} />
        </span>
        <span className="cc-theme-trigger-label">{currentTheme.label}</span>
        <FaChevronDown size={10} />
      </button>

      {open && <div className="cc-theme-popover">{renderPanelContent()}</div>}
    </div>
  );
}
