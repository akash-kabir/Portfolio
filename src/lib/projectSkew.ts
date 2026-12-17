import gsap from "gsap";
import Lenis from "lenis";

const SKEW_MAX = 6;
const K = 120;
const C = 2 * .9 * Math.sqrt(K);
const shear = (degrees: number) => "skewY(" + degrees + "deg)";

let checked = false;
function checkStack(dialog: HTMLElement, stack: HTMLElement) {
  if (checked || !stack.querySelector("figure")) return;
  checked = true;
  // Measure synchronously before paint. The bounding box of a positive Y
  // shear runs from the top-left corner to the bottom-right corner.
  const images = Array.from(stack.querySelectorAll("img"));
  const flat = images.map(img => img.getBoundingClientRect());
  stack.style.transform = shear(SKEW_MAX);
  const tilted = images.map(img => img.getBoundingClientRect());
  stack.style.transform = "";
  const slope = Math.tan(SKEW_MAX * Math.PI / 180);
  let clear = true;
  for (let el = stack.parentElement; el && el !== dialog; el = el.parentElement) {
    const css = getComputedStyle(el);
    clear &&= css.overflow === "visible" && css.clipPath === "none" && css.maskImage === "none";
  }
  const parallel = tilted.every((rect, i) => {
    const rise = rect.height - flat[i].height;
    if (Math.abs(rise - rect.width * slope) >= .5) return false;
    if (!i) return true;
    const prev = tilted[i - 1];
    const leftGap = rect.top - (prev.top + flat[i - 1].height);
    const rightGap = rect.bottom - flat[i].height - prev.bottom;
    // Compare at the same x even for a narrower portrait image.
    return Math.abs(rightGap - leftGap - slope * (rect.width - prev.width)) < .5;
  });
  const scrollbar = dialog.offsetWidth - dialog.clientWidth;
  if (parallel && clear && scrollbar === 0) console.info("Project stack checks passed");
  else console.error("Project stack checks failed", { parallel, clear, scrollbar });
}

// Observe a synthetic 100px wheel test without scrolling a developer's page on load.
let testedWheel = false;
function wheelCheck(dialog: HTMLElement, lenis: Lenis) {
  let start = -1, origin = 0, previous = 0, largest = 0, moving = false, monotonic = true;
  function begin(e: WheelEvent) {
    if (testedWheel || e.isTrusted || e.deltaY !== 100 || lenis.limit - lenis.scroll < 100) return;
    testedWheel = true;
    start = gsap.ticker.time;
    origin = previous = lenis.scroll;
  }
  dialog.addEventListener("wheel", begin, { passive: true });
  return {
    sample(time: number) {
      if (start < 0) return;
      const elapsed = time - start;
      const delta = lenis.scroll - previous;
      monotonic &&= delta >= 0;
      if (elapsed >= .3 && elapsed < .4 && delta > 0) moving = true;
      largest = Math.max(largest, delta);
      previous = lenis.scroll;
      if (elapsed < 1.2) return;
      start = -1;
      const travel = previous - origin;
      const pass = monotonic && moving && largest < travel * .25 && Math.abs(travel - 100) < 1;
      const report = { travel, largest, monotonic, moving };
      if (pass) console.info("Project inertia passed", report);
      else console.error("Project inertia failed", report);
    },
    destroy() { dialog.removeEventListener("wheel", begin); },
  };
}

export function mountProjectSkew(dialog: HTMLDialogElement) {
  const content = dialog.querySelector<HTMLElement>(".overlay-content")!;
  const stack = content.querySelector<HTMLElement>(".image-stack")!;
  const bar = content.querySelector<HTMLElement>(".overlay-head")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width: 767px)");
  let s = 0, sv = 0, vf = 0, theta = 0;
  let dispose: (() => void) | undefined;

  function enable() {
    const lenis = new Lenis({
      wrapper: dialog, content, lerp: .08, smoothWheel: true,
      wheelMultiplier: 1, touchMultiplier: 1, syncTouch: false,
      gestureOrientation: "vertical",
    });
    let last = lenis.scroll;
    const test = import.meta.env.DEV ? wheelCheck(dialog, lenis) : null;
    if (import.meta.env.DEV) checkStack(dialog, stack);

    function tick(time: number, ms: number) {
      if (document.hidden || !dialog.open) return;
      lenis.raf(time * 1000);
      test?.sample(time);
      const dt = Math.max(.001, Math.min(.05, ms / 1000));
      const velocity = (lenis.scroll - last) / dt;
      last = lenis.scroll;
      if (!velocity && !vf && !s && !sv) return;
      vf += (velocity - vf) * .35;
      if (Math.abs(vf) < 30) vf = 0;
      // Lenis caches wrapper.clientHeight via its resize observer.
      const target = -Math.max(-1, Math.min(1, vf / (1.6 * lenis.dimensions.height)));
      sv += (K * (target - s) - C * sv) * dt;
      s += sv * dt;
      if (!target && Math.abs(s) < .001 && Math.abs(sv) < .001) s = sv = 0;
      theta = s * (mobile.matches ? 4 : SKEW_MAX);
      stack.style.transform = theta ? shear(theta) : "";
    }

    function syncLock() {
      if (content.querySelector(".project-lightbox[open]")) lenis.stop();
      else lenis.start();
      last = lenis.scroll;
    }
    const lightbox = new MutationObserver(syncLock);
    lightbox.observe(content, { childList: true });
    syncLock();

    function focus(event: FocusEvent) {
      const el = event.target;
      if (!(el instanceof HTMLElement) || el.closest("header, .project-lightbox")
        || !el.matches(":focus-visible") || lenis.isStopped) return;
      const rect = el.getBoundingClientRect();
      const offset = bar.offsetHeight + 24;
      if (rect.top < offset || rect.bottom > dialog.clientHeight)
        lenis.scrollTo(el, { offset: -offset, duration: .6 });
    }
    function keyboard(event: KeyboardEvent) {
      if (lenis.isStopped || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const page = dialog.clientHeight - bar.offsetHeight;
      let y = lenis.targetScroll;
      switch (event.key) {
        case "Home": y = 0; break;
        case "End": y = lenis.limit; break;
        case "ArrowUp": y -= 40; break;
        case "ArrowDown": y += 40; break;
        case "PageUp": y -= page; break;
        case "PageDown": y += page; break;
        case " ":
          if (event.target instanceof HTMLButtonElement) return;
          y += event.shiftKey ? -page : page;
          break;
        default: return;
      }
      event.preventDefault();
      lenis.scrollTo(y);
    }

    dialog.addEventListener("focusin", focus);
    dialog.addEventListener("keydown", keyboard);
    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      dialog.removeEventListener("focusin", focus);
      dialog.removeEventListener("keydown", keyboard);
      lightbox.disconnect();
      test?.destroy();
      lenis.destroy();
      stack.style.transform = "";
      s = sv = vf = theta = 0;
    };
  }

  // A mouse drag on the artwork pans the page. Keep taps and short clicks
  // on the original button, and leave touch gestures to the browser.
  let drag: { id: number; y: number; scroll: number } | undefined;
  function down(e: PointerEvent) {
    if (e.pointerType !== "mouse" || e.button !== 0 || !(e.target instanceof Element)
      || e.target.closest(".project-lightbox, header, .project-details")) return;
    drag = { id: e.pointerId, y: e.clientY, scroll: dialog.scrollTop };
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId || !(e.buttons & 1)) return;
    const delta = drag.y - e.clientY;
    if (!dialog.hasPointerCapture(e.pointerId)) {
      if (Math.abs(delta) < 5) return;
      dialog.setPointerCapture(e.pointerId);
    }
    dialog.scrollTop = drag.scroll + delta;
  }
  function end() { drag = undefined; }
  function preventGhost(e: DragEvent) { e.preventDefault(); }
  stack.addEventListener("dragstart", preventGhost);
  dialog.addEventListener("pointerdown", down);
  dialog.addEventListener("pointermove", move);
  dialog.addEventListener("pointerup", end);
  dialog.addEventListener("pointercancel", end);

  function configure() {
    dispose?.();
    dispose = reduced.matches ? undefined : enable();
  }
  configure();
  reduced.addEventListener("change", configure);
  if (import.meta.env.DEV) {
    Object.defineProperty(window, "__skew", { configurable: true, value: Object.freeze({
      get s() { return s; }, get vf() { return vf; }, get theta() { return theta; },
    }) });
  }
  return () => {
    stack.removeEventListener("dragstart", preventGhost);
    dialog.removeEventListener("pointerdown", down);
    dialog.removeEventListener("pointermove", move);
    dialog.removeEventListener("pointerup", end);
    dialog.removeEventListener("pointercancel", end);
    reduced.removeEventListener("change", configure);
    dispose?.();
    if (import.meta.env.DEV) Reflect.deleteProperty(window, "__skew");
  };
}
