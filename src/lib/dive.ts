import gsap from "gsap";
import { skyState } from "./skyState";
import { viewport } from "./viewport";

const DIVE_DURATION = 2.2;
const MOBILE_DIVE_DURATION = 1.8;
const WORK_DURATION = 1.8;
const SWEEP_HEIGHT = 2.6;
const BAND = .2;
const cloud = document.createElement("canvas");
const leadingBank = document.createElement("canvas");
const puff = new Image();
let preparation: Promise<void> | undefined;

export function prepareSweep() {
  return preparation ??= bake();
}

async function bake() {
  puff.src = "/cloud.webp";
  await puff.decode().catch(() => {});
  const w = cloud.width = 1024, h = cloud.height = 2048;
  const ctx = cloud.getContext("2d")!;
  let seed = 137;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // A single texture at 1x. Mirror the banks around a solid, known coverage band.
  ctx.fillStyle = "#f4f9fd";
  ctx.fillRect(0, Math.floor(h * BAND), w, Math.ceil(h * (1 - 2 * BAND)) + 2);
  for (const side of [1, -1]) {
    ctx.setTransform(1, 0, 0, side, 0, side === 1 ? 0 : h);
    for (let i = 0; i < 32; i++) {
      const x = i / 31 * w, r = 80 + random() * 126;
      const y = h * BAND - 36 + 44 * Math.cos(i * .6);
      if (puff.naturalWidth) ctx.drawImage(puff, x - r * 1.6, y - r * 1.55, r * 3.2, r * 1.9);
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, "#f4f9fd");
      gradient.addColorStop(.45, "#f4f9fd");
      gradient.addColorStop(1, "rgba(244,249,253,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const feather = ctx.createLinearGradient(0, h * .12, 0, h * BAND);
    feather.addColorStop(0, "rgba(244,249,253,0)");
    feather.addColorStop(1, "#f4f9fd");
    ctx.fillStyle = feather;
    ctx.fillRect(0, h * .12, w, h * .08 + 2);
    if (puff.naturalWidth) {
      ctx.globalAlpha = .23;
      for (let i = 0; i < 7; i++)
        ctx.drawImage(puff, i * w / 6 - 225, h * (.23 + random() * .035), 450, 152);
      ctx.globalAlpha = 1;
    }
  }
  cloud.className = "dive-cloud";
  cloud.setAttribute("aria-hidden", "true");
  document.getElementById("root")!.after(cloud);
}

// Reuse the opaque sweep, with a closer, billowing edge facing the sky.
// Only allocate the second texture when the Work entrance is first used.
function prepareLeadingBank() {
  if (leadingBank.width === cloud.width) return;
  const w = leadingBank.width = cloud.width, h = leadingBank.height = cloud.height;
  leadingBank.className = "dive-cloud";
  leadingBank.setAttribute("aria-hidden", "true");
  const ctx = leadingBank.getContext("2d")!;
  ctx.drawImage(cloud, 0, 0);
  if (!puff.naturalWidth) return;
  for (let i = 0; i < 18; i++) {
    const x = i / 17;
    const size = w * (.27 + .09 * Math.cos(i * 2.4));
    const edge = h * (.845 + .045 * Math.cos(x * 2 * Math.PI) + .015 * Math.sin(19 * x));
    ctx.globalAlpha = .68;
    ctx.drawImage(puff, x * w - size / 2, edge - size * .32, size, size * .68);
  }
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const lift = gsap.parseEase("power3.in"), camera = gsap.parseEase("power2.in");
const sweep = gsap.parseEase("power2.inOut"), land = gsap.parseEase("power3.out");

// Each bank covers the viewport at the midpoint of its own sweep. The
// different travel times leave a brief moving window between their edges.
const WORK_LIFT_END = .29;
const WORK_SKY = .32;
const WORK_SWAP = .62;
const glide = gsap.parseEase("sine.inOut");
function bankY(t: number, midpoint: number, span: number) {
  return 1 - (1 + SWEEP_HEIGHT) * glide(clamp(.5 + (t - midpoint) / span));
}

// One reversible clock. Hold it at full cloud coverage for the view swap.
export async function dive(entering: boolean, swap: () => void | Promise<void>,
  work?: HTMLDialogElement, outgoing?: HTMLDialogElement | null) {
  const page = work ?? document.getElementById("about")!;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // A native dialog must be open for the entire fade in either direction.
    const swapFirst = work ? entering : !entering;
    page.style.opacity = entering ? "0" : "1";
    if (swapFirst) await swap();
    await gsap.to(page, { opacity: entering ? 1 : 0, duration: .25, ease: "none" });
    if (!swapFirst) await swap();
    page.style.opacity = "";
    return;
  }
  await prepareSweep();
  const duration = work ? WORK_DURATION : viewport.w < 768 ? MOBILE_DIVE_DURATION : DIVE_DURATION;
  const words = Array.from(page.querySelectorAll<HTMLElement>(work ? "#work-index-title span" : ".about-word"));
  const list = work?.querySelector<HTMLElement>("ol");
  const sky = work && document.querySelector<HTMLElement>(".sky");
  const swapAt = work ? WORK_SWAP : .5;
  const landAt = swapAt + .08;
  const source = work ? "#work, #work-gl" : outgoing ? ".work-index-content" : ".intro-lift";
  let layers = document.querySelectorAll<HTMLElement>(source);
  const clock = { t: entering ? 0 : 1 };
  let y = 0;
  function draw() {
    const t = clock.t;
    const up = clamp(t / (work ? WORK_LIFT_END : .41));
    const shift = `translate3d(0,${-1.1 * viewport.h * lift(up)}px,0)`;
    for (const layer of layers) layer.style.transform = shift;
    if (work) {
      const first = bankY(t, WORK_SKY, .56);
      leadingBank.style.transform = `translate3d(0,${first * viewport.h}px,0)`;
      y = bankY(t, WORK_SWAP, .69);
      // Switch the live sky on and off only behind solid cloud.
      const through = !work.open && t >= WORK_SKY;
      sky?.classList.toggle("work-sky", through);
      skyState.dive = through ? .001 + .42 * camera((t - WORK_SKY) / (WORK_SWAP - WORK_SKY)) : 0;
    } else {
      skyState.dive = camera(up);
      y = 1 - (1 + SWEEP_HEIGHT) * sweep(clamp((duration * t - .15) / (duration - .3)));
    }
    cloud.style.transform = `translate3d(0,${y * viewport.h}px,0)`;
    words.forEach((word, i) => {
      const p = clamp(((t - landAt) * duration - .07 * i) / ((.96 - landAt) * duration - .14));
      word.style.transform = `translate3d(0,${(1 - land(p)) * 110}%,0)`;
    });
    if (list) list.style.transform = `translate3d(0,${(1 - land(clamp((t - landAt - .01) / (.96 - landAt)))) * 48}px,0)`;
  }
  const root = document.getElementById("root")!;
  // Only the trailing cloud bank needs to follow the dialog into the top layer.
  try {
    outgoing?.append(cloud);
    if (work) {
      prepareLeadingBank();
      cloud.before(leadingBank);
      leadingBank.style.willChange = "transform";
      leadingBank.style.visibility = "visible";
      root.classList.add("work-diving");
      if (work.open) work.append(cloud);
    }
    cloud.style.willChange = "transform";
    draw();
    cloud.style.visibility = "visible";
    const advance = (t: number) => gsap.to(clock, {
      t, duration: duration * Math.abs(t - clock.t), ease: "none", onUpdate: draw,
    });
    await advance(swapAt);
    if (import.meta.env.DEV) {
      const coverage = Math.min(1, y + (1 - BAND) * SWEEP_HEIGHT) - Math.max(0, y + BAND * SWEEP_HEIGHT);
      console.assert(coverage >= .98, "Cloud sweep coverage", coverage);
    }
    await swap();
    if (outgoing) root.after(cloud);
    // On About → Work the index becomes a native modal during the swap.
    if (!work && !entering) document.querySelector(".work-index[open]")?.append(cloud);
    if (work) {
      if (work.open) work.append(cloud);
      else leadingBank.after(cloud);
    }
    if (!layers.length) layers = document.querySelectorAll<HTMLElement>(source);
    draw();
    await advance(entering ? 1 : 0);
  } finally {
    cloud.style.visibility = "hidden";
    cloud.style.willChange = "";
    if (work) {
      leadingBank.remove();
      leadingBank.style.willChange = "";
      root.after(cloud);
      root.classList.remove("work-diving");
    }
    if (!work && cloud.parentElement !== root.parentElement) root.after(cloud);
    sky?.classList.remove("work-sky");
    for (const layer of layers) layer.style.transform = "";
    skyState.dive = 0;
    words.forEach(word => word.style.transform = "");
    if (list) list.style.transform = "";
  }
}
