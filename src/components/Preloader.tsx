import { useLayoutEffect, useRef } from "react";
import { startup, warmupState } from "../lib/warmup";
export function Preloader() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    function sync() {
      const el = ref.current!;
      el.dataset.progress = String(warmupState.progress);
      el.classList.toggle(
        "ready",
        warmupState.revealed || warmupState.siteReady,
      );
    }
    sync();
    startup.addEventListener("change", sync);
    return () => startup.removeEventListener("change", sync);
  }, []);
  return <div className="preloader" aria-hidden="true" ref={ref} />;
}
