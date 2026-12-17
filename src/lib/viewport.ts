const isTouch = matchMedia("(pointer: coarse)").matches;
const root = document.documentElement;
let applied = 0, ignored = 0;
let lastHeight = innerHeight;

function measure() {
  const probes = ["lvh", "svh"].map(unit => {
    const probe = document.createElement("div");
    probe.style.cssText = `position:fixed;top:0;left:0;width:0;visibility:hidden;height:100vh;height:100${unit}`;
    document.body.append(probe);
    return probe;
  });
  const [lvh, svh] = probes.map(p => p.getBoundingClientRect().height || innerHeight);
  for (const probe of probes) probe.remove();
  if (isTouch) {
    // Freeze the CSS units too. Some WebViews and device emulators resize even lvh.
    root.style.setProperty("--large-height", lvh + "px");
    root.style.setProperty("--small-height", svh + "px");
    root.dataset.touch = svh > 560 ? "tall" : "short";
  }
  lastHeight = innerHeight;
  return { w: innerWidth, h: lvh, lvh, svh };
}

export const viewport = { ...measure(), isTouch };
export const layoutEvent = isTouch ? "viewportlayout" : "resize";

// Keep the browser's extra scroll range separate from the frozen layout.
let extraRange = viewport.h - innerHeight, previousRange = 0;
export function restorePosition(y: number, oldEnd: number, newEnd: number) {
  const ratio = Math.min(1, y / Math.max(1, oldEnd + previousRange));
  return ratio * (newEnd + extraRange);
}

if (import.meta.env.DEV) {
  Object.defineProperty(window, "__viewport", { configurable: true, get: () => ({
    ...viewport, applied, ignored,
  }) });
}

function rects() {
  return Array.from(document.querySelectorAll(
    ".title-line, .project-card:nth-child(-n+2), #contact-heading"
  ), el => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height];
  }).flat();
}

let timer = 0, checked = false;
function resize() {
  if (!isTouch) {
    viewport.w = innerWidth;
    viewport.h = viewport.lvh = viewport.svh = innerHeight;
    return;
  }
  clearTimeout(timer);
  const test = import.meta.env.DEV && !checked && Math.abs(innerHeight - lastHeight) === 70;
  const before = test ? rects() : [];
  const y = scrollY, a = applied, i = ignored;
  timer = window.setTimeout(() => {
    if (Math.abs(innerWidth - viewport.w) < 1 && Math.abs(innerHeight - lastHeight) <= .22 * viewport.lvh) {
      ignored++;
      extraRange = viewport.h - innerHeight;
      if (import.meta.env.DEV && test && before.length === 20 && scrollY === y) {
        const after = rects();
        const stable = before.every((v, k) => Math.abs(v - after[k]) <= .5);
        console.assert(applied === a && ignored === i + 1 && stable, "Toolbar changed layout", before, after);
        checked = true;
      }
      return;
    }
    previousRange = extraRange;
    Object.assign(viewport, measure());
    extraRange = viewport.h - innerHeight;
    applied++;
    window.dispatchEvent(new Event(layoutEvent));
  }, 120);
}
window.addEventListener("resize", resize);
if (import.meta.hot) import.meta.hot.dispose(() => {
  clearTimeout(timer);
  window.removeEventListener("resize", resize);
});
