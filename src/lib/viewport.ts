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

// Android Chrome offsets scrollY in the opposite direction while its toolbar
// moves. Track the bottom of the visual viewport against the fixed scene.
// Limit the adjustment to browser chrome, excluding the keyboard and zoom.
export function toolbarInset() {
  const visible = window.visualViewport;
  if (!isTouch || !visible || visible.scale !== 1 || innerWidth !== viewport.w) return 0;
  return Math.max(0, viewport.lvh - Math.max(viewport.svh, visible.height));
}

// The track extends at the bottom when the viewport outgrows the scene.
// Only a shorter viewport adds scrollable distance beyond the last frame.
const remainingRange = () => Math.max(0, viewport.h - innerHeight);
let extraRange = remainingRange(), previousRange = 0;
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
    const withinToolbarRange = innerHeight >= viewport.svh - 1 && innerHeight <= viewport.lvh + 1;
    // Some WebViews report identical svh and lvh. Use the long side for the
    // fallback so rotating a phone doesn't shrink the toolbar allowance.
    const toolbarAllowance = .22 * Math.max(viewport.w, viewport.lvh);
    if (innerWidth === viewport.w &&
        (withinToolbarRange || Math.abs(innerHeight - lastHeight) <= toolbarAllowance)) {
      ignored++;
      extraRange = remainingRange();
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
    extraRange = remainingRange();
    applied++;
    window.dispatchEvent(new Event(layoutEvent));
  }, 120);
}
window.addEventListener("resize", resize);
if (import.meta.hot) import.meta.hot.dispose(() => {
  clearTimeout(timer);
  window.removeEventListener("resize", resize);
});
