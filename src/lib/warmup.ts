import { bakeContact } from "./bakeContact";
import { bakeAtlas } from "./botanicalAtlas";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { projects } from "../data/projects";
import { measureLabels } from "../components/Cursor";
export const warmupState = {
  progress: 0,
  siteReady: false,
  revealed: false,
  priming: false,
};
export const preparations: Promise<unknown>[] = [];
export const startup = new EventTarget();
export let finishSky: () => void;
const skyReady = new Promise<void>((resolve) => {
  finishSky = resolve;
});
export function reveal() {
  if (warmupState.revealed) return;
  warmupState.revealed = true;
  document.documentElement.classList.remove("warming");
  startup.dispatchEvent(new Event("change"));
}
export const fontsReady = Promise.all([
  document.fonts.load("16px Geist"),
  document.fonts.load("32px Instrument"),
  document.fonts.load("italic 32px Instrument"),
]).then(() => document.fonts.ready);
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

export function warmup() {
  return (run ??= (async () => {
    await fontsReady;
    measureLabels(projects.map(project => project.title));
    ScrollTrigger.refresh();
    warmupState.progress = 0.2;
    preparations.push(bakeContact());
    if (startWork) preparations.push(startWork());
    startWork = undefined;
    const sources = new Set(
      [
        "/sky.webp",
        "/cloud.webp",
        "/sky-bank.webp",
        "/sky-distance.webp",
        "/grain.webp",
        ...projects.map((p) => p.poster ?? p.cover),
        ...Array.from(document.images, (img) => img.currentSrc || img.src),
      ].filter(Boolean),
    );
    await Promise.allSettled(
      [...sources].map((src) => {
        const img = new Image();
        img.src = src;
        return img.decode();
      }),
    );
    warmupState.progress = 0.55;
    await Promise.allSettled([skyReady, ...preparations]);
    await idle();
    warmupState.progress = 0.85;
    if (!warmupState.revealed) {
      warmupState.priming = true;
      try {
        startup.dispatchEvent(new Event("prime"));
      } finally {
        warmupState.priming = false;
      }
    }
    ScrollTrigger.refresh();
    warmupState.progress = 1;
    warmupState.siteReady = true;
    reveal();
    startup.dispatchEvent(new Event("change"));
  })());
}
