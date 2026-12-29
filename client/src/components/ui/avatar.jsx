import React, { useState } from "react";
import { cn } from "../../lib/utils";

const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("") || "?";

const TONES = ["--cc-mod-course", "--cc-mod-exam", "--cc-mod-code", "--cc-mod-mentor"];
const toneFor = (name = "") =>
  TONES[[...name].reduce((sum, ch) => sum + ch.codePointAt(0), 0) % TONES.length];

/** Photo when there is one, otherwise initials in a steady per-person colour. */
export function Avatar({ src, name, size = 40, className }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const tone = `var(${toneFor(name)})`;
  const showImage = src && src !== failedSrc;
  return (
    <span
      className={cn("tw:relative tw:inline-grid tw:shrink-0 tw:place-items-center tw:overflow-hidden tw:rounded-full tw:font-semibold", className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.36),
        color: tone,
        background: `color-mix(in srgb, ${tone} 15%, var(--cc-surface))`,
      }}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailedSrc(src)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}
