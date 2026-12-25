import gsap from "gsap";
import { skyState } from "./skyState";
import { viewport } from "./viewport";

const DIVE_DURATION = 2.2;
const MOBILE_DIVE_DURATION = 1.8;
const SWEEP_HEIGHT = 2.6;
const BAND = .2;
const cloud = document.createElement("canvas");
let preparation: Promise<void> | undefined;

export function prepareSweep() {
  return preparation ??= bake();
}

async function bake() {
  const puff = new Image();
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

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const lift = gsap.parseEase("power3.in"), camera = gsap.parseEase("power2.in");
const sweep = gsap.parseEase("power2.inOut"), land = gsap.parseEase("power3.out");

// One reversible clock. Hold it at the opaque midpoint if a cold Home needs to mount.
export async function dive(entering: boolean, swap: () => Promise<void>) {
  const about = document.getElementById("about")!;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    about.style.opacity = entering ? "0" : "1";
    if (!entering) await swap();
    await gsap.to(about, { opacity: entering ? 1 : 0, duration: .25, ease: "none" });
    if (entering) await swap();
    about.style.opacity = "";
    return;
  }
  await prepareSweep();
  const duration = viewport.w < 768 ? MOBILE_DIVE_DURATION : DIVE_DURATION;
  const words = Array.from(about.querySelectorAll<HTMLElement>(".about-word"));
  let intro = document.querySelector<HTMLElement>(".intro-lift");
  const clock = { t: entering ? 0 : 1 };
  let y = 0;
  function draw() {
    const t = clock.t;
    const up = clamp(t / .41);
    if (intro) intro.style.transform = `translate3d(0,${-1.1 * viewport.h * lift(up)}px,0)`;
    skyState.dive = camera(up);
    y = 1 - (1 + SWEEP_HEIGHT) * sweep(clamp((duration * t - .15) / (duration - .3)));
    cloud.style.transform = `translate3d(0,${y * viewport.h}px,0)`;
    words.forEach((word, i) => {
      const p = clamp(((t - .58) * duration - .07 * i) / (.38 * duration - .14));
      word.style.transform = `translate3d(0,${(1 - land(p)) * 110}%,0)`;
    });
  }
  cloud.style.willChange = "transform";
  draw();
  cloud.style.visibility = "visible";
  const half = (t: number) => gsap.to(clock, { t, duration: duration / 2, ease: "none", onUpdate: draw });
  await half(.5);
  if (import.meta.env.DEV) {
    const coverage = Math.min(1, y + (1 - BAND) * SWEEP_HEIGHT) - Math.max(0, y + BAND * SWEEP_HEIGHT);
    console.assert(coverage >= .98, "Cloud sweep coverage", coverage);
  }
  await swap();
  intro = document.querySelector<HTMLElement>(".intro-lift");
  draw();
  await half(entering ? 1 : 0);
  cloud.style.visibility = "hidden";
  cloud.style.willChange = "";
  if (intro) intro.style.transform = "";
  skyState.dive = 0;
  words.forEach(word => word.style.transform = "");
}
