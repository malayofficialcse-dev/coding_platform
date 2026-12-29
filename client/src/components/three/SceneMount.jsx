import React, { Component, Suspense, lazy, useEffect, useRef, useState } from "react";
import { useTheme } from "../../contexts/ThemeContext";
import { cn } from "../../lib/utils";

const ModuleScene = lazy(() => import("./ModuleScene"));

const media = (query) => typeof window !== "undefined" && window.matchMedia(query).matches;

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

/* The emblem is decoration: if WebGL dies, the page carries on without it. */
class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Loads Three.js only once the slot is on screen, the browser is idle and the
 * viewport is wide enough, then pauses rendering whenever it scrolls away.
 */
export default function SceneMount({ kind, tone, zoom, minWidth = 900, className }) {
  const slot = useRef(null);
  const { theme } = useTheme();
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = slot.current;
    if (!node || !media(`(min-width: ${minWidth}px)`) || navigator.connection?.saveData || !supportsWebGL()) return;
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    const cancel = window.cancelIdleCallback || clearTimeout;
    let handle;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting && !handle) handle = idle(() => setReady(true), { timeout: 1200 });
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      if (handle) cancel(handle);
    };
  }, [minWidth]);

  return (
    <div ref={slot} aria-hidden="true" className={cn("cc-scene", className)}>
      {ready && (
        <SceneBoundary>
          <Suspense fallback={null}>
            <div className="cc-scene-canvas">
              <ModuleScene
                kind={kind}
                tone={tone}
                zoom={zoom}
                theme={theme}
                active={visible}
                still={media("(prefers-reduced-motion: reduce)")}
              />
            </div>
          </Suspense>
        </SceneBoundary>
      )}
    </div>
  );
}
