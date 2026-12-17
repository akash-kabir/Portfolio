import { finishSky } from "../lib/warmup";
import { lazy, Suspense, useEffect, useState } from "react";
const CloudCanvas = lazy(() => import("./CloudCanvas"));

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
        <Suspense fallback={null}>
          <CloudCanvas />
        </Suspense>
      )}
    </div>
  );
}
