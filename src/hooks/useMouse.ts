import gsap from "gsap";
import { useEffect, useRef } from "react";

// Raw screen coordinates, independent of the pill's easing and offset.
export const pointer = { x: 0, y: 0 };

export function useMouse() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    let x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      moving = false,
      seen = false;
    const tick = () => {
      x += (tx - x) * 0.3;
      y += (ty - y) * 0.3;
      if (ref.current)
        ref.current.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      if (Math.abs(tx - x) + Math.abs(ty - y) <= 0.3) {
        moving = false;
        gsap.ticker.remove(tick);
      }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "touch") {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
      }
      tx = e.clientX + 12;
      ty = e.clientY + 14;
      if (!seen) {
        x = tx;
        y = ty;
        seen = true;
      }
      if (ref.current) ref.current.style.opacity = "1";
      if (!moving) {
        moving = true;
        gsap.ticker.add(tick);
      }
    };
    const leave = () => {
      if (ref.current) ref.current.style.opacity = "0";
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return ref;
}
