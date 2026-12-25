import { packCards, parallaxX } from "./workLayout";
import { bakeClouds, skyLuminance } from "./bakeContact";
import { layoutEvent, viewport } from "./viewport";

export const CONTACT_START_AT_CONTENT_RIGHT = .38;
export const CONTACT_SCROLL_LEN_VW = 1.15;
// On About, begin while the last interest is readable. Give the wipe enough
// travel to keep its leading edge clear of the text as both move upwards.
export const CONTACT_START_AT_CONTENT_BOTTOM = .70;
export const ABOUT_CONTACT_SCROLL_LENGTH = 1.5;
const CLEAR_AT = -.02;

// Match the gallery's card positions and account for caption widths.
export function contactRun(work: HTMLElement, vertical: boolean, scrollPerWidth: number) {
  const L = vertical ? viewport.h : viewport.w;
  const elements = Array.from(work.querySelectorAll<HTMLElement>(".project-card"));
  const rects = vertical ? [] : packCards(elements.length, L, viewport.h).rects;
  const extents: number[] = [];
  let bottom = 0;
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i], caption = el.querySelector<HTMLElement>(".caption")!;
    if (vertical) {
      bottom = Math.max(bottom, el.getBoundingClientRect().bottom + scrollY,
        caption.getBoundingClientRect().bottom + scrollY);
    } else {
      const r = rects[i];
      extents.push(caption.scrollWidth > Math.ceil(r.w) ? caption.scrollWidth : r.w);
    }
  }
  function edgeAt(pan: number) {
    if (vertical) return bottom - pan;
    let right = -Infinity;
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i], left = L + r.x - pan;
      right = Math.max(right, left + extents[i] + parallaxX(left, r.w, r.parallax, L));
    }
    return right;
  }
  function crossing(fraction: number) {
    if (vertical) return bottom - fraction * L;
    if (!rects.length) return L;
    // All screen edges decrease monotonically, even with bounded parallax.
    let lo = 0, hi = edgeAt(0) + L;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      if (edgeAt(mid) > fraction * L) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  const start = crossing(CONTACT_START_AT_CONTENT_RIGHT);
  const stop = crossing(CLEAR_AT);
  const length = CONTACT_SCROLL_LEN_VW * L;
  if (import.meta.env.DEV) {
    let minimum = Infinity;
    for (let i = 0; i < 40; i++) {
      const c = i / 39;
      const edge = edgeAt(Math.min(stop, start + c * length * L / scrollPerWidth));
      if (edge <= 0) continue;
      const gap = frontAt(c) - edge/L;
      minimum = Math.min(minimum, gap);
      console.assert(gap >= .14, "Contact gap failed", { c, gap });
    }
    console.info("Minimum contact gap over 40 samples", minimum);
  }
  return { start, stop, length, edgeAt };
}

const CORE = .55;
const ALONG = .62, CROSS = 1;
const RADIUS = ALONG / CORE;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const slide = (vertical: boolean, px: number) =>
  vertical ? `translate3d(0,${px}px,0)` : `translate3d(${px}px,0,0)`;

const arrival = (c: number) => clamp((c - .42) / .48);
const remaining = (q: number) => (1-q)**4;
function frontAt(c: number) {
  const ease = .6*c + .2*(1 - Math.cos(Math.PI*c));
  return .98 - 1.58 * ease;
}

function rowContrast(y: number) {
  // WCAG relative luminance of #2a1b4d in linear sRGB.
  const plum = .01811928452;
  return (skyLuminance(y) + .05) / (plum + .05);
}

export function contactMotion(section: HTMLElement, vertical: boolean, reduce: boolean) {
  const root = section.parentElement!;
  const about = root.classList.contains("about-stage");
  const sceneHeight = () => about ? viewport.svh : viewport.h;
  const orb = root.querySelector<HTMLElement>(".contact-orb")!;
  const sky = root.querySelector<HTMLElement>(".contact-sky")!;
  const clouds = root.querySelector<HTMLElement>(".contact-clouds")!;
  const heading = section.querySelector("h2")!;
  const copy = section.querySelector<HTMLElement>(".contact-copy")!;
  const list = section.querySelector<HTMLElement>(".contact-index")!;
  const words = Array.from(heading.querySelectorAll<HTMLElement>(".contact-word"));
  const rows = Array.from(list.querySelectorAll<HTMLElement>("button,a"));
  const rules = Array.from(list.querySelectorAll<HTMLElement>(".contact-rule"));
  const footer = section.querySelector("footer")!;
  const track = about ? root.closest("main")!.querySelector<HTMLElement>(".about-page")!
    : root.querySelector<HTMLElement>(".world")!;
  const state = { c: 0, q: 0, front: 0, covered: false, contentRight: Infinity, gap: 0, skyOpacity: 0 };
  let L = 0, W = 0, start = 0, footerStart = 0;
  let driftTime = 0, pointer = 0, target = 0;
  const fine = matchMedia("(pointer:fine) and (hover:hover)");
  function move(e: PointerEvent) {
    if (!reduce && fine.matches && e.pointerType !== "touch")
      target = 1.2 * (1 - 2*e.clientX / innerWidth);
  }
  function leave() { target = 0; }
  function cloudPosition() {
    const drift = reduce ? 0 : 1.5 * Math.sin(driftTime * Math.PI / 20);
    const rise = reduce ? 0 : 14 * (1 - clamp((state.c - .62) / .33)) ** 3;
    clouds.style.transform = `translate3d(${drift + pointer}vw,${rise * sceneHeight() / 100}px,0)`;
  }
  function tick(ms: number) {
    if (reduce || state.c < .98 || document.hidden) return;
    driftTime = (driftTime + Math.min(ms, 100) / 1000) % 40;
    pointer += (target - pointer) * .05;
    cloudPosition();
  }

  function setEdge(right: number) {
    if (state.contentRight === right) return;
    state.contentRight = right;
    if (!about) document.body.classList.toggle("work-cleared", right <= CLEAR_AT * L + .001);
    if (!state.c) positionOrb(0);
    state.gap = state.front - right;
  }

  function positionOrb(c: number) {
    const t = reduce ? 1 : c;
    const growth = 1 - .2 * (1 - clamp(t / .6)) ** 3;
    const a = RADIUS * L * growth, b = CROSS / CORE * W * growth;
    // Roll the first 2% into view only as the work edge reaches the start.
    const lead = !c && !reduce ? Math.min(.03*L,
      Math.max(0, state.contentRight - (about ? CONTACT_START_AT_CONTENT_BOTTOM : CONTACT_START_AT_CONTENT_RIGHT)*L)) : 0;
    const front = frontAt(t)*L + lead;
    const center = front + a;
    const sx = (vertical ? b : a) / (viewport.isTouch ? viewport.w / 2 : 512);
    const sy = (vertical ? a : b) / (viewport.isTouch ? sceneHeight() / 2 : 512);
    state.front = front;
    state.gap = front - state.contentRight;
    state.covered = (center / (growth * ALONG * L))**2 + (.5 / (growth * CROSS))**2 <= 1;
    orb.style.transform = `translate3d(${vertical ? W/2-b : front}px,${vertical ? front : W/2-b}px,0) scale(${sx},${sy})`;
  }

  function paint(c: number) {
    const q = arrival(c);
    state.c = c;
    state.q = q;
    positionOrb(c);
    orb.style.willChange = c > 0 && c < 1 ? (reduce ? "opacity" : "transform") : "";
    orb.style.opacity = reduce ? String(clamp((c - .35) / .5)) : "1";
    state.skyOpacity = clamp((c - .55) / .35);
    sky.style.opacity = String(state.skyOpacity);
    clouds.style.opacity = String(reduce ? state.skyOpacity : clamp((c - .62) / .33));
    cloudPosition();

    const lag = reduce ? 0 : remaining(q);
    copy.style.transform = slide(vertical, start * lag);
    for (let i = 0; i < words.length; i++)
      words[i].style.transform = slide(vertical, .03 * i * L * lag);
    for (let i = 0; i < rows.length; i++)
      rows[i].style.transform = slide(vertical, (.06 + .02*i) * L * lag);
    footer.style.transform = slide(vertical, (footerStart + .10 * L) * lag);
    // A 60ms stagger on the normalized one-second entrance scrubs in both directions.
    const drawTime = .5 - .06 * (rules.length - 1);
    for (let i = 0; i < rules.length; i++) {
      const progress = reduce ? 1 : clamp((q - .5 - .06*i) / drawTime);
      rules[i].style.transform = `scaleX(${progress})`;
    }
    section.style.opacity = reduce ? String(q) : "1";
    section.style.visibility = q > 0 ? "visible" : "hidden";
    if (section.inert !== (q < .9)) section.inert = q < .9;
    section.setAttribute("aria-hidden", String(q < .9));
    if (!about) document.body.classList.toggle("contact-covered", c >= .90);
    track.inert = c >= .85;
  }

  // Touch landscape still scrolls vertically, but the headline fits on one line.
  let wasNarrow: boolean | undefined, widthRatio = 1;

  function resize() {
    // CSS can switch line counts before GSAP replaces the breakpoint context.
    const narrow = viewport.w < 768;
    if (!about && !viewport.isTouch && vertical !== narrow) return;
    if (wasNarrow !== narrow) {
      heading.style.fontSize = "100px";
      const measured = narrow ? heading.querySelector<HTMLElement>(".contact-line")! : heading;
      widthRatio = measured.getBoundingClientRect().width / 100;
      wasNarrow = narrow;
    }
    const lineHeight = narrow ? 2 * .92 : .95;
    const w = section.clientWidth, h = viewport.svh;
    L = vertical ? sceneHeight() : w;
    W = vertical ? w : viewport.h;
    section.classList.remove("footer-in-flow");
    const gap = parseFloat(getComputedStyle(list).marginTop);
    const space = h - footer.offsetHeight - list.offsetHeight - gap;
    const maxHeight = Math.min((h <= 560 ? .28 : .36) * h, space - .10*h);
    const fontSize = Math.min(copy.getBoundingClientRect().width / widthRatio, maxHeight / lineHeight);
    heading.style.fontSize = Math.max(1, fontSize) + "px";
    const height = heading.getBoundingClientRect().height;
    // A narrow portrait column can leave the first row in the darker blue.
    // Move the block down just enough to keep the plum type on lilac.
    const firstCenter = height + gap + rows[0].offsetHeight / 2;
    const preferred = Math.max(72, Math.min(150, h * .12), sceneHeight()*.37 - firstCenter);
    const anchor = Math.max(.10*h, Math.min(preferred, .46*h - height, space - height));
    section.style.setProperty("--anchor", anchor + "px");
    const base = copy.offsetTop;
    if (base + copy.offsetHeight > footer.offsetTop)
      section.classList.add("footer-in-flow");
    start = L - (vertical ? base : copy.offsetLeft);
    footerStart = L - (vertical ? footer.offsetTop : footer.offsetLeft);

    if (import.meta.env.DEV) {
      if (about) {
        for (let i = 0; i < 40; i++) {
          const c = i / 39;
          const bottom = CONTACT_START_AT_CONTENT_BOTTOM - c * ABOUT_CONTACT_SCROLL_LENGTH;
          console.assert(frontAt(c) - bottom >= .14, "Vertical contact gap failed", c);
        }
      }
      const top = (base + heading.offsetTop) / h, bottom = top + height/h;
      const light = [skyLuminance(top*h/sceneHeight()), skyLuminance(bottom*h/sceneHeight())];
      console.info("Contact headline luminance", ...light);
      console.assert(Math.max(...light) <= .30, "Contact sky too bright", light);
      console.assert(top >= .10 - 1/h && bottom <= .46 + 1/h, "Contact heading outside band", top, bottom);
      const contrasts = rows.map(row => rowContrast((base + row.parentElement!.offsetTop + row.offsetHeight/2) / sceneHeight()));
      console.info("Contact row contrast", ...contrasts);
      console.assert(contrasts.every(r => r >= 4.5), "Contact row contrast below 4.5", contrasts);
      for (let i = 0; i < 40; i++) {
        const c = .42 + .48 * i / 39;
        const left = L - start + start * remaining(arrival(c));
        console.assert(left >= (frontAt(c) + .08) * L, "Content crosses the wipe", c);
      }
    }
    paint(state.c);
  }

  const dev = window as Window & { __contact?: typeof state };
  resize();
  if (import.meta.env.DEV) {
    if (!about) dev.__contact = state;
    console.assert(frontAt(.8) <= -.1 && ((frontAt(1)+RADIUS)/ALONG)**2 + (.5/CROSS)**2 <= 1,
      "Contact core does not cover the viewport");
    for (let el: HTMLElement | null = copy; el; el = el.parentElement) {
      const style = getComputedStyle(el);
      console.assert(style.backgroundColor === "rgba(0, 0, 0, 0)" && style.backgroundImage === "none",
        "Opaque contact wrapper", el);
      if (el === root || el.id === "root") break;
    }
  }
  function relayout() {
    resize();
    if (viewport.isTouch) void bakeClouds(root, sceneHeight());
  }
  window.addEventListener(layoutEvent, relayout);
  window.addEventListener("pointermove", move, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  return {
    paint, setEdge, tick, resize,
    dispose() {
      window.removeEventListener(layoutEvent, relayout);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      if (!about) document.body.classList.remove("contact-covered", "work-cleared");
      track.inert = false;
      if (import.meta.env.DEV && !about) delete dev.__contact;
    },
  };
}
