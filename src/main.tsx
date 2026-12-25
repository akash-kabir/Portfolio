import "./styles/tokens.css";
import "./styles/site.css";
import { createRef } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Cursor, clearLabel, setFace } from "./components/Cursor";
import { fontsReady, idle, revealDirectAbout } from "./lib/warmup";
import { directAbout, setTheme, views, type View } from "./lib/views";
import { dive, prepareSweep } from "./lib/dive";
import type { AboutHandle } from "./About";
import type { HomeHandle } from "./Home";

const homeTitle = document.title;
const host = document.getElementById("root")!;
const root = createRoot(host);
const home = createRef<HomeHandle>(), about = createRef<AboutHandle>();
let Home: typeof import("./Home").Home | undefined;
let About: typeof import("./About").About | undefined;
let savedY: number | undefined;
let returnPanel: "home" | "work" | undefined;
let pushed = false, pending: View | undefined;
let booting = true;
const route = (): View => location.hash === "#about" ? "about" : "home";
const preload = () => { void import("./About").catch(() => {}); };

function render() {
  flushSync(() => root.render(<>
    {Home && <Home ref={home} open={open} preload={preload} />}
    {About && <About ref={about} close={close} />}
    <Cursor />
  </>));
}

function showHome(show: boolean) {
  const node = document.getElementById("home-view");
  if (!node) return;
  node.inert = !show;
  node.setAttribute("aria-hidden", String(!show));
}

function showAbout(show: boolean) {
  const node = document.getElementById("about")!;
  node.inert = !show;
  node.setAttribute("aria-hidden", String(!show));
}

function select(view: View) {
  const entering = view === "about";
  views.view = view;
  views.paused = entering;
  showHome(!entering);
  document.documentElement.classList.toggle("in-about", entering);
  document.title = entering ? "About, Mirza Akash Kabir" : homeTitle;
  setTheme(entering ? "#f7f7f7" : views.homeColor);
}

function open() {
  if (views.phase !== "idle" || views.view === "about") return;
  history.pushState(null, "", "#about");
  pushed = true;
  void change("about");
}

function close(panel?: "home" | "work") {
  if (views.phase !== "idle" || views.view !== "about") return;
  returnPanel = panel;
  if (pushed) history.back();
  else {
    if (!panel) history.replaceState(null, "", "#home");
    void change("home");
  }
}

function syncRoute() {
  if (booting || views.phase !== "idle") pending = route();
  else if (route() !== views.view) void change(route());
}
function drain() {
  const next = pending;
  pending = undefined;
  if (next && next !== views.view) void change(next);
}

async function change(next: View) {
  const entering = next === "about";
  const panel = returnPanel;
  returnPanel = undefined;
  if (panel) history.replaceState(null, "", "#" + panel);
  views.phase = entering ? "entering" : "leaving";
  const lock = new AbortController();
  for (const type of ["wheel", "touchmove", "click", "keydown"])
    window.addEventListener(type, block, { capture: true, passive: false, signal: lock.signal });
  host.setAttribute("aria-busy", "true");
  document.documentElement.classList.add("diving");
  clearLabel();
  setFace("(o_o)");
  if (import.meta.env.DEV) {
    console.assert(getComputedStyle(host).pointerEvents === "none" && host.ariaBusy === "true", "Dive input lock");
  }
  if (entering) {
    home.current!.stop();
    savedY = scrollY;
    try {
      About = (await import("./About")).About;
    } catch {
      // Retry through a fresh document if a deployment invalidated the lazy chunk.
      location.reload();
      return;
    }
    render();
    showAbout(false);
  } else {
    about.current!.stop();
  }
  const coldHome = !entering && !Home ? import("./Home") : null;
  await dive(entering, async () => {
    if (entering) {
      select("about");
      showAbout(true);
      about.current!.reset();
    } else {
      if (coldHome) {
        Home = (await coldHome).Home;
        render();
        showHome(false);
        await home.current!.ready;
      }
      showAbout(false);
      select("home");
      home.current!.restore(savedY, panel);
    }
  });
  if (!entering) {
    About = undefined;
    render();
    views.c = 0;
  }
  views.phase = "idle";
  lock.abort();
  host.removeAttribute("aria-busy");
  document.documentElement.classList.remove("diving");
  if (entering) about.current!.start();
  else {
    home.current!.start();
    const target = document.querySelector<HTMLElement>(panel ? "#" + panel : ".intro-links a")!;
    if (panel) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    if (import.meta.env.DEV && !panel && savedY !== undefined)
      console.assert(Math.abs(scrollY - savedY) <= 1, "Home scroll restoration", savedY, scrollY);
  }
  drain();
}

function block(event: Event) {
  if (views.phase === "idle") return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
window.addEventListener("keydown", event => {
  if (views.view === "about" && event.key === "Escape" && !event.repeat) close();
});
window.addEventListener("popstate", syncRoute);
window.addEventListener("hashchange", syncRoute);

async function boot() {
  if (directAbout) {
    select("about");
    const [page] = await Promise.all([import("./About"), fontsReady, document.fonts.load('500 16px "Project Geist"')]);
    About = page.About;
    render();
    revealDirectAbout();
    about.current!.start();
    if (import.meta.env.DEV) console.assert(!Home && !host.querySelector(".sky, #work-gl"), "Deep link initialized WebGL");
  } else {
    const [page] = await Promise.all([import("./Home"), fontsReady]);
    Home = page.Home;
    render();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) void idle().then(prepareSweep);
    await home.current!.ready;
  }
  booting = false;
  drain();
}
void boot();
