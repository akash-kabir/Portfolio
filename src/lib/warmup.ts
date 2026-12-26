import { bakeAtlas } from "./botanicalAtlas";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { projects } from "../data/projects";
import { measureLabels } from "../components/Cursor";
export const warmupState = {
  siteReady: false,
  revealed: false,
  priming: false,
};
const preparations: Promise<unknown>[] = [];
export function prepareContact(task: Promise<void>) {
  preparations.push(task);
}
export const startup = new EventTarget();
export let finishSky: () => void;
const skyReady = new Promise<void>((resolve) => {
  finishSky = resolve;
});
const loader = document.querySelector<HTMLElement>(".preloader")!;
const cover = document.querySelector<HTMLElement>(".reloading .reload-cover");
const skipLoader = document.documentElement.classList.contains("skip-loader");
const digits = skipLoader ? [] : loader.querySelectorAll<HTMLElement>(".load-count i");
const duration = 2000;
const started = performance.now();
const deadline = started + duration;

export async function revealReload() {
  if (!cover) return;
  // Native dialogs sit above every z-index. Lift the blanket over the open page.
  const dialog = document.querySelector<HTMLDialogElement>("dialog.overlay[open]");
  if (dialog) dialog.append(cover);
  try {
    cover.classList.add("revealing");
    const lift = cover.getAnimations({ subtree: true })
      .filter(animation => animation.effect?.getTiming().iterations !== Infinity);
    await Promise.allSettled(lift.map(animation => animation.finished));
  } finally {
    cover.remove();
    document.documentElement.classList.remove("reloading");
    document.getElementById("root")!.inert = false;
  }
}

// Step through fixed-width glyphs on the compositor while the main thread prepares the scene.
digits.forEach((strip, index) => {
  strip.textContent = (index === 0 ? "01" : "01234567890").split("").join("\n");
  const cycles = index === 2 ? 10 : 1;
  strip.style.animation = index === 0
    ? `count-hundreds ${duration}ms steps(1) forwards`
    : `count-digits ${duration / cycles}ms steps(10) ${cycles} forwards`;
});

const animations = loader.getAnimations({ subtree: true });
for (const animation of animations) animation.startTime = started;
const countdown = skipLoader ? Promise.resolve() : new Promise<void>(resolve => {
  function tick(now: number) {
    const percent = Math.floor(100 * Math.min(1, Math.max(0, (now - started) / duration)));
    loader.setAttribute("aria-valuenow", String(percent));
    if (now >= deadline) {
      for (const animation of animations) animation.finish();
      resolve();
    } else requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
});

function within(task: Promise<unknown>, ms: number) {
  let timer: number;
  const timeout = new Promise<boolean>(resolve => {
    timer = window.setTimeout(() => resolve(false), ms);
  });
  return Promise.race([task.then(() => true), timeout]).finally(() => clearTimeout(timer));
}

const fonts = Promise.allSettled([
  document.fonts.load("16px Geist"),
  document.fonts.load("32px Instrument"),
  document.fonts.load("italic 32px Instrument"),
]);
export const fontsReady = within(fonts, 1200);
let run: Promise<void> | undefined;
export const idle = () =>
  new Promise<void>((done) => {
    if ("requestIdleCallback" in window)
      window.requestIdleCallback(() => done(), { timeout: 64 });
    else setTimeout(done, 0);
  });
export function prepareGarden(pieces: Parameters<typeof bakeAtlas>[0]) {
  const atlas = bakeAtlas(pieces, idle);
  preparations.push(atlas);
  return atlas;
}

let startWork: (() => Promise<void>) | undefined;
export function prepareWork(prepare: () => Promise<void>) {
  if (run) void prepare();
  else startWork = prepare;
}

async function prepare() {
  // Allow the title's layout effect to register its atlas before taking the snapshot.
  await fontsReady;
  measureLabels(projects.map(project => project.title));
  ScrollTrigger.refresh();
  const tasks = preparations.splice(0);
  tasks.push(skyReady);
  if (startWork) tasks.push(startWork());
  startWork = undefined;
  for (const src of ["/sky.webp", "/grain.webp"]) {
    const img = new Image();
    img.src = src;
    tasks.push(img.decode());
  }
  await Promise.allSettled(tasks);
  warmupState.siteReady = true;
}

async function start(position: () => void) {
  try {
    // Refresh waits for textures, shader compilation and the first sky frames.
    // Fall back to the static scene if a resource never settles.
    const budget = cover?.isConnected ? 8000
      : document.documentElement.classList.contains("direct-about") ? 1500
      : skipLoader ? 0 : deadline - performance.now();
    await within(prepare(), budget);
    ScrollTrigger.refresh();
    position();
    ScrollTrigger.update();
    warmupState.priming = true;
    startup.dispatchEvent(new Event("prime"));
    warmupState.priming = false;
    await countdown;
    loader.setAttribute("aria-hidden", "true");
    await Promise.allSettled(loader.getAnimations().map(animation => animation.finished));
  } finally {
    warmupState.priming = false;
    warmupState.revealed = true;
    document.documentElement.classList.remove("warming");
    if (!cover?.isConnected) document.getElementById("root")!.inert = false;
    loader.remove();
  }
}

export function revealDirectAbout() {
  measureLabels([]);
  document.documentElement.classList.remove("warming");
  if (!cover) document.getElementById("root")!.inert = false;
  loader.remove();
}

export function warmup(position: () => void) {
  return run ??= start(position);
}
