import { finishSky } from "../lib/warmup";
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
const CloudCanvas = lazy(async () => {
  try {
    const { loadCloudCanvas } = await import("./CloudCanvas");
    return { default: await loadCloudCanvas() };
  } catch {
    finishSky();
    return { default: () => <></> };
  }
});

// Keep the CSS sky and the rest of the page if a chunk or texture fails.
class SkyFallback extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { finishSky(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function SkyClouds() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    function start() {
      const context = document
        .createElement("canvas")
        .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
      if (context) {
        context.getExtension("WEBGL_lose_context")?.loseContext();
        setEnabled(true);
      } else finishSky();
    }
    function configure() {
      setEnabled(false);
      if (
        motion.matches ||
        nav.connection?.saveData ||
        (nav.deviceMemory ?? 8) <= 2 ||
        navigator.hardwareConcurrency <= 2
      ) {
        finishSky();
        return;
      }
      start();
    }
    configure();
    motion.addEventListener("change", configure);
    return () => {
      motion.removeEventListener("change", configure);
    };
  }, []);
  return (
    <div className="sky" aria-hidden="true">
      {enabled && (
        <SkyFallback>
          <Suspense fallback={null}>
            <CloudCanvas />
          </Suspense>
        </SkyFallback>
      )}
    </div>
  );
}
