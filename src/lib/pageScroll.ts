import gsap from "gsap";
import Lenis from "lenis";
import { viewport } from "./viewport";

export function createPageScroll(wrapper: HTMLElement, content: HTMLElement) {
  return new Lenis({
    wrapper, content, lerp: .08, autoResize: false,
    syncTouch: viewport.isTouch, syncTouchLerp: .08,
  });
}

export function scrollToEdge(wrapper: HTMLElement, engine: Lenis | null, end: boolean) {
  const y = end ? wrapper.scrollHeight - wrapper.clientHeight : 0;
  if (!engine) { wrapper.scrollTop = y; return; }
  const duration = Math.max(1.6, Math.min(2.6, Math.abs(y - wrapper.scrollTop) / viewport.svh * .5));
  engine.start();
  engine.scrollTo(y, { duration, easing: gsap.parseEase("expo.inOut") });
}
