import { projects } from "../data/projects";
import { assertPacking, packCards, parallaxX } from "./workLayout";
import { prepareWork } from "./warmup";
import { workGL } from "./workGL";
import { viewport } from "./viewport";
import { cardPointer, clearLabel, setLabel } from "../components/Cursor";
import { pointer } from "../hooks/useMouse";

export const WORK_START_AT_PEEL = .30;
export const MOBILE_WORK_INSET = .08;
const STIFFNESS = 120;
const DAMPING = 2 * .9 * Math.sqrt(STIFFNESS);
const PARALLAX_LERP = .08;
const HOVER_ZOOM = 1.08;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

export function workArrival(peel: number) {
  return clamp((peel - WORK_START_AT_PEEL) / (1 - WORK_START_AT_PEEL), 0, 1);
}

function makeCard(button: HTMLElement, index: number) {
  return {
    button, index, px: 0, py: 0,
    frame: button.querySelector<HTMLElement>(".project-frame")!,
    image: button.querySelector("img")!,
    parallax: 0,
    left: 0, top: 0, w: 0, h: 0,
    x: NaN, y: NaN, rawX: NaN, shift: NaN, shiftY: NaN, vx: 0,
    zoom: 1, opacity: 1, dim: 0, s: 0, sv: 0,
  };
}

type Card = ReturnType<typeof makeCard>;

function assertCaptions(cards: Card[]) {
  const images = cards.map(c => c.frame.getBoundingClientRect());
  const captions = cards.map(c => c.button.querySelector(".caption")!.getBoundingClientRect());
  const intersects = (a: DOMRect, b: DOMRect) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  for (const [i, caption] of captions.entries()) {
    const image = images.findIndex(r => intersects(caption, r));
    const other = captions.findIndex((r, j) => j !== i && intersects(caption, r));
    if (image !== -1 || other !== -1 || caption.top < images[i].bottom) {
      console.error("Caption collision", { i, image, other });
      return;
    }
  }
  console.info("Mobile captions pass", viewport.w, viewport.h);
}

function bend(card: Card, dt: number, vw: number) {
  const target = Math.abs(card.vx) < .02 * vw ? 0 : Math.tanh(1.25 * -card.vx / (.73 * vw));
  if (!target && !card.s && !card.sv) return;
  card.sv += (STIFFNESS * (target - card.s) - DAMPING * card.sv) * dt;
  card.s += card.sv * dt;
  if (!target && Math.abs(card.s) < .001 && Math.abs(card.sv) < .001) {
    card.s = card.sv = 0;
  }
}

function follow(value: number, target: number, factor: number) {
  return Math.abs(target - value) < .001 ? target : value + (target - value) * factor;
}

export function workMotion(work: HTMLElement, desktop: boolean, reduce: boolean) {
  const gallery = work.querySelector<HTMLElement>(".gallery")!;
  const cards = Array.from(gallery.querySelectorAll<HTMLElement>(".project-card"), makeCard);
  let vw = 0, vh = 0, dpr = 1;
  let report: ReturnType<typeof assertPacking> | undefined;
  let lastScroll = NaN, mobileEnd = 0, dirty = true, shown = false, painted = false;
  let hovered: Card | undefined, selected: Card | undefined;
  let pointed: Card | undefined;
  let pointerX = 0, pointerY = 0;
  let gl: ReturnType<typeof workGL>;
  let disposed = false;
  let waitingForLandscape = false;
  const usesNativeCovers = () => viewport.isTouch && vh > vw;

  function hover(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    hovered = event.type === "pointerenter" ? cards.find(c => c.button === event.currentTarget) : undefined;
    dirty = true;
  }
  function frameHover(event: PointerEvent) {
    if (event.pointerType === "touch" || selected) return;
    if (event.type === "pointerenter") {
      if (!cardPointer.matches) return;
      pointed = cards.find(c => c.frame === event.currentTarget);
      if (!pointed) return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      setLabel(projects[pointed.index].title);
    } else if (pointed?.frame === event.currentTarget) {
      pointed = undefined;
      clearLabel();
    }
    dirty = true;
  }
  for (const card of cards) {
    card.button.addEventListener("pointerenter", hover);
    card.button.addEventListener("pointerleave", hover);
    if (!reduce && !viewport.isTouch) {
      card.frame.addEventListener("pointerenter", frameHover);
      card.frame.addEventListener("pointerleave", frameHover);
    }
  }

  function packMobile() {
    const captionHeight = clamp(.034 * vw, 13, 15) * 1.2;
    const gap = Math.max(10, .026 * vw);
    const padY = Math.max(captionHeight + 16, .12 * vh), padX = .06 * vw;
    const origin = gallery.getBoundingClientRect().top + scrollY;
    let next = MOBILE_WORK_INSET * vh;
    gallery.style.setProperty("--caption-gap", gap + "px");
    for (const [i, card] of cards.entries()) {
      const style = card.button.style;
      const [a, b = 1] = style.getPropertyValue("--aspect").split("/").map(Number);
      const fraction = parseFloat(style.getPropertyValue("--card-width")) * .022;
      card.w = Math.min(.88, fraction) * vw * (vw >= 768 ? .6 : 1);
      card.h = card.w * b / a;
      card.left = i % 2 ? vw - padX - card.w : padX;
      card.top = origin + next;
      style.transform = "";
      style.setProperty("--work-x", card.left + "px");
      style.setProperty("--work-y", next + "px");
      style.setProperty("--work-w", card.w + "px");
      style.setProperty("--work-h", card.h + "px");
      next += card.h + gap + captionHeight + padY;
    }
    const height = cards.length ? next - padY + MOBILE_WORK_INSET * vh : 0;
    gallery.style.height = height + "px";
    mobileEnd = origin + height - vh;
    if (import.meta.env.DEV) assertCaptions(cards);
  }

  function layout() {
    vw = viewport.w;
    vh = viewport.h;
    dpr = devicePixelRatio;
    lastScroll = NaN;
    dirty = true;
    if (desktop) {
      const packed = packCards(cards.length, vw, vh);
      work.style.setProperty("--track-width", packed.trackWidth + "px");
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i], rect = packed.rects[i];
        card.left = rect.x;
        card.top = rect.y;
        card.w = rect.w;
        card.h = rect.h;
        card.parallax = rect.parallax;
        const style = card.button.style;
        style.setProperty("--work-x", card.left + "px");
        style.setProperty("--work-y", card.top + "px");
        style.setProperty("--work-w", card.w + "px");
        style.setProperty("--work-h", card.h + "px");
      }
      if (import.meta.env.DEV) report = assertPacking(packed, vw, vh);
    } else if (viewport.isTouch) {
      packMobile();
    } else {
      for (const card of cards) card.button.style.transform = "";
      const bounds = gallery.getBoundingClientRect();
      mobileEnd = bounds.bottom + scrollY - vh;
      for (const card of cards) {
        const rect = card.frame.getBoundingClientRect();
        card.left = rect.left - bounds.left;
        card.top = rect.top + scrollY;
        card.w = rect.width;
        card.h = rect.height;
      }
    }
    for (const card of cards) {
      // A resize is not a scroll impulse. Preserve the running spring and hover.
      card.rawX = card.shift = card.shiftY = NaN;
      card.vx = 0;
    }
    if (waitingForLandscape && !usesNativeCovers()) {
      waitingForLandscape = false;
      void prepareGallery();
    }
  }

  // The vertical layout is measured together with the section bounds.
  if (desktop) layout();
  if (cards.length) prepareWork(prepareGallery);

  async function prepareGallery() {
    if (disposed) return;
    // Portrait touch uses the DOM images. Only allocate the extra WebGL
    // context and upload textures if the device switches to landscape.
    waitingForLandscape = !reduce && usesNativeCovers();
    if (!reduce && !waitingForLandscape) {
      try {
        gl = workGL(cards, () => {
          // A background tab can lose and recover its context between ticks.
          shown = painted = false;
          dirty = true;
          work.classList.remove("gl-ready");
        });
        if (gl) {
          gl.resize(vw, vh, dpr);
          await gl.prime(); // Decodes the card images before uploading them.
          dirty = true;
          return;
        }
      } catch {
        gl?.dispose();
        gl = undefined;
      }
    }
    await Promise.allSettled(cards.map(card => card.image.decode()));
  }

  let checkTimer = 0;
  function assertFlat() {
    if (!import.meta.env.DEV || !gl || !shown || dirty || disposed) return;
    for (let i = 0; i < cards.length; i++) {
      const p = gl.planes[i], u = p.material.uniforms;
      const rect = cards[i].frame.getBoundingClientRect();
      console.assert(u.uShift.value === 0 &&
        Math.abs(rect.x - (p.position.x - p.scale.x / 2)) <= .5 &&
        Math.abs(rect.y - (-p.position.y - p.scale.y / 2)) <= .5 &&
        Math.abs(rect.width - p.scale.x) <= .5 && Math.abs(rect.height - p.scale.y) <= .5,
        "Flat work plane differs from its hit area", i);
    }
  }

  function tick(_time: number, elapsedMs: number, x: number, peel: number) {
    if (document.hidden) return;
    // Portrait touch cards have no horizontal bend. Let the browser render
    // the original covers at device resolution instead of the capped canvas.
    const nativeCovers = usesNativeCovers();
    const active = !nativeCovers && !!gl?.ready && peel >= .25;
    // The timeline tracks the visible bottom edge. Native card positions
    // already move with the document, so they need no second toolbar offset.
    const scroll = desktop ? (x - 2) * vw : scrollY;
    const moved = scroll !== lastScroll;
    const resized = active && gl!.resize(vw, vh, dpr);
    if (pointed && (pointerX !== pointer.x || pointerY !== pointer.y)) {
      pointerX = pointer.x;
      pointerY = pointer.y;
      dirty = true;
    }
    if (!dirty && !moved && !resized && shown === active) return;
    lastScroll = scroll;
    const dt = Math.min(elapsedMs / 1000, .033);
    const ease = 1 - Math.exp(-dt * 10);
    let nearby = false, changing = false;
    for (const card of cards) {
      const previous = card.rawX;
      const baseX = desktop ? vw + card.left - scroll : card.left;
      const baseY = desktop ? card.top : card.top - scroll;
      if (desktop) {
        card.rawX = baseX + parallaxX(baseX, card.w, card.parallax, vw);
      } else if (vh > vw) {
        // Portrait cards enter from below with the native vertical scroll.
        card.rawX = card.left;
      } else {
        const start = card.top - vh;
        const span = Math.max(1, Math.min(.28 * vh, mobileEnd - start));
        const fraction = card === cards[0]
          ? workArrival(peel)
          : clamp((scroll - start) / span, 0, 1);
        card.rawX = card.left + (vw - card.left) * (1 - fraction);
      }
      card.vx = Number.isFinite(previous) && elapsedMs > 0 ? (card.rawX - previous) * 1000 / elapsedMs : 0;
      if (Math.abs(card.vx) < .001) card.vx = 0;
      const near = card.rawX < vw + card.w && card.rawX > -2 * card.w &&
        baseY < vh + card.w && baseY + card.h > -card.w;
      if (near) nearby = true;
      const zoom = pointed === card ? HOVER_ZOOM : hovered === card && !selected ? 1.06 : 1;
      const opacity = selected === card ? 0 : 1;
      const dim = hovered && hovered !== card && !selected ? .4 : 0;
      if (active && near) {
        bend(card, dt, vw);
        card.zoom = follow(card.zoom, zoom, ease);
        card.opacity = follow(card.opacity, opacity, ease);
        card.dim = follow(card.dim, dim, ease);
        if (card.s || card.sv || card.zoom !== zoom || card.opacity !== opacity || card.dim !== dim) changing = true;
      } else {
        card.s = card.sv = 0;
        card.zoom = zoom;
        card.opacity = opacity;
        card.dim = dim;
      }
      const snap = !nativeCovers && !moved && !card.s && !card.sv;
      card.x = snap ? Math.round(card.rawX * dpr) / dpr : card.rawX;
      card.y = snap ? Math.round(baseY * dpr) / dpr : baseY;
      if (active && near && !selected && (pointed === card || card.px || card.py)) {
        let tx = 0, ty = 0;
        if (pointed === card) {
          tx = clamp(2 * (pointerX - card.x) / card.w - 1, -1, 1);
          ty = clamp(2 * (pointerY - card.y) / card.h - 1, -1, 1);
        }
        card.px = follow(card.px, tx, PARALLAX_LERP);
        card.py = follow(card.py, ty, PARALLAX_LERP);
        if (card.px !== tx || card.py !== ty) changing = true;
      } else {
        card.px = card.py = 0;
      }
      const shift = card.x - baseX, shiftY = card.y - baseY;
      if (Math.abs(shift - card.shift) > .0001 || shiftY !== card.shiftY || !Number.isFinite(card.shift)) {
        card.button.style.transform = nativeCovers ? "" : `translate3d(${shift}px,${shiftY}px,0)`;
        card.shift = shift;
        card.shiftY = shiftY;
      }
    }
    dirty = changing || moved;
    if (active && (nearby || painted)) {
      gl!.draw();
      painted = nearby;
      if (import.meta.env.DEV && !dirty && nearby) {
        clearTimeout(checkTimer);
        checkTimer = window.setTimeout(assertFlat, 0);
      }
    }
    if (active !== shown) {
      shown = active;
      work.classList.toggle("gl-ready", active);
      if (gl) gl.canvas.style.visibility = active ? "visible" : "hidden";
    }
  }

  function overlay(slug?: string) {
    selected = cards.find(card => card.button.dataset.slug === slug);
    if (selected) {
      pointed = undefined;
      clearLabel();
    }
    dirty = true;
  }

  function snapshot(slug: string) {
    const card = cards.find(c => c.button.dataset.slug === slug);
    if (!shown || !card) return;
    const clone = card.image.cloneNode() as HTMLImageElement;
    clone.className = "work-snapshot";
    Object.assign(clone.style, {
      left: card.x + "px", top: card.y + "px", width: card.w + "px", height: card.h + "px",
    });
    document.body.append(clone);
    return clone;
  }

  const dev = window as Window & { __work?: object };
  if (import.meta.env.DEV) {
    const hoverState = Object.freeze({
      get index() { return pointed?.index ?? -1; },
      get px() { return pointed?.px ?? 0; },
      get py() { return pointed?.py ?? 0; },
    });
    const stats = Object.freeze({
      get planes() { return gl?.planes.length ?? 0; },
      get drawCalls() { return shown && painted ? gl?.calls ?? 0 : 0; },
    });
    dev.__work = Object.freeze({
      get hover() { return hoverState; },
      get vx() { return cards.map(card => card.vx); },
      get s() { return cards.map(card => card.s); },
      get uShift() { return cards.map((_, i) => gl?.planes[i].material.uniforms.uShift.value ?? 0); },
      get gl() { return stats; },
      get layout() { return report; },
    });
  }

  function check(fractionAt35: number) {
    if (!import.meta.env.DEV || !cards.length) return;
    for (let el: HTMLElement | null = gallery; el; el = el.parentElement) {
      const style = getComputedStyle(el);
      console.assert(style.backgroundColor === "rgba(0, 0, 0, 0)" && style.backgroundImage === "none",
        "Opaque work wrapper", el);
      if (el.id === "root") break;
    }
    const first = cards[0];
    const left = (distance: number) => {
      const base = vw + first.left - distance;
      return base + parallaxX(base, first.w, first.parallax, vw);
    };
    console.assert(left(0) >= vw, "Project entered early");
    console.assert(left(fractionAt35 * vw) >= .72 * vw, "Project crossed title too soon");
  }

  function dispose() {
    disposed = true;
    clearLabel();
    clearTimeout(checkTimer);
    gl?.dispose();
    work.classList.remove("gl-ready");
    work.style.removeProperty("--track-width");
    gallery.style.removeProperty("--caption-gap");
    gallery.style.removeProperty("height");
    for (const card of cards) {
      for (const key of ["--work-x", "--work-y", "--work-w", "--work-h"])
        card.button.style.removeProperty(key);
      card.button.removeEventListener("pointerenter", hover);
      card.button.removeEventListener("pointerleave", hover);
      card.frame.removeEventListener("pointerenter", frameHover);
      card.frame.removeEventListener("pointerleave", frameHover);
      card.button.style.transform = "";
    }
    if (import.meta.env.DEV) delete dev.__work;
  }
  return {
    layout, tick, check, dispose, overlay, snapshot,
    get trackWidth() { return work.offsetWidth; },
    get firstCardLeft() { return cards[0]?.left ?? 0; },
  };
}
