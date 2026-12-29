import { useEffect } from "react";

/* Cards that lean towards the pointer. Listed once here so every page gets the
 * same behaviour without each card carrying its own mouse handlers. */
const TILT = [
  "[data-tilt]",
  ".cc-course-card",
  ".exl-card",
  ".mc-session-card",
  ".cc-action-tile",
].join(",");

const MAX_DEGREES = 5;

/** One delegated listener drives the 3D tilt and pointer light for all cards. */
export function useCardTilt() {
  useEffect(() => {
    if (
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;

    let current = null;
    let frame = 0;
    const reset = (el) => {
      if (!el) return;
      el.classList.remove("is-tilting");
      ["--rx", "--ry"].forEach((name) => el.style.removeProperty(name));
    };
    const onMove = (event) => {
      const card = event.target.closest?.(TILT) || null;
      if (card !== current) {
        reset(current);
        current = card;
        card?.classList.add("is-tilting");
      }
      if (!card || frame) return;
      const { clientX, clientY } = event;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!current) return;
        const box = current.getBoundingClientRect();
        const x = (clientX - box.left) / box.width;
        const y = (clientY - box.top) / box.height;
        current.style.setProperty("--rx", `${((0.5 - y) * MAX_DEGREES).toFixed(2)}deg`);
        current.style.setProperty("--ry", `${((x - 0.5) * MAX_DEGREES).toFixed(2)}deg`);
        current.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        current.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      });
    };
    const onLeave = () => {
      reset(current);
      current = null;
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      onLeave();
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);
}
