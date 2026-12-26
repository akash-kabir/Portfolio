import "./styles/tokens.css";
import "./styles/site.css";
import { createRef } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Cursor, clearLabel, setFace } from "./components/Cursor";
import type { Destination } from "./components/PageHeader";
import { fontsReady, idle, revealDirectAbout } from "./lib/warmup";
import { directAbout, setTheme, views } from "./lib/views";
import { initialRoute, projectUrl, readRoute, savedPosition, visit, type Panel, type Route } from "./lib/routes";
import { dive, prepareSweep } from "./lib/dive";
import type { AboutHandle } from "./About";
import type { HomeHandle } from "./Home";

const homeTitle = document.title;
const host = document.getElementById("root")!;
const root = createRoot(host);
const home = createRef<HomeHandle>(), about = createRef<AboutHandle>();
let Home: typeof import("./Home").Home | undefined;
let About: typeof import("./About").About | undefined;
let current = initialRoute;
let busy = true, pending = false;
const preload = () => { void import("./About").catch(() => {}); };

function render() {
  flushSync(() => root.render(<>
    {Home && <Home ref={home} navigate={navigate} preload={preload}
      openProject={project => go(projectUrl(project))} close={close} />}
    {About && <About ref={about} navigatePage={navigate} />}
    <Cursor />
  </>));
}

function show(id: string, visible: boolean) {
  const node = document.getElementById(id);
  if (!node) return;
  node.inert = !visible;
  node.setAttribute("aria-hidden", String(!visible));
}

function selectAbout(active: boolean) {
  views.view = active ? "about" : "home";
  views.paused = active;
  show("home-view", !active);
  show("about", active);
  document.documentElement.classList.toggle("in-about", active);
  setTheme(active ? "#f7f7f7" : views.homeColor);
}

function updateTitle(route: Route) {
  const label = route.project?.title ?? (route.page === "about" ? "About" : route.page === "work" ? "All Work" : "");
  document.title = label ? label + ", Mirza Akash Kabir" : homeTitle;
}

function go(path: string, panel?: Panel) {
  if (busy) return;
  visit(current, path, panel);
  void syncRoute();
}

function navigate(to: Destination) {
  // About handles its own scroll-to-top before delegating the second press.
  if (to === "about" && current.page === "about") return go("/", "intro");
  if (to === "work" && current.page === "work") {
    if (current.project) return close();
    const list = home.current!.work;
    if (list.scrollTop <= 1) return go("/", "more");
    list.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    return;
  }
  if (to === "home" || to === "contact") go(to === "home" ? "/" : "/#contact", to);
  else go("/" + to);
}

function close() {
  if (busy || views.phase !== "idle") return;
  if (current.entry.from) {
    history.back();
    return;
  }
  // A direct link has no in-site history entry to consume.
  const parent = current.project ? "/work" : "/";
  const panel = current.page === "about" ? "intro" : "more";
  history.replaceState({ portfolio: { panel } }, "", parent);
  void syncRoute();
}

function lockDive(entering: boolean) {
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
  return () => {
    views.phase = "idle";
    lock.abort();
    host.removeAttribute("aria-busy");
    document.documentElement.classList.remove("diving");
  };
}

function showWork(route: Route) {
  const dialog = home.current!.work;
  dialog.showModal();
  dialog.scrollTop = route.entry.scroll ?? 0;
  dialog.querySelector("h1")!.focus({ preventScroll: true });
  setTheme("#f7f7f7");
}

function restoreHome(route: Route) {
  const y = savedPosition(route.entry);
  const fallback = route.page === "work" || current.page === "work" ? "work" : "intro";
  home.current!.restore(y, y === undefined ? route.entry.panel ?? fallback : undefined);
  setTheme(views.homeColor);
}

function resumeHome(route: Route) {
  home.current!.start();
  const panel = route.entry.panel;
  const destination = panel ?? (current.page === "work" ? "more" : "intro");
  const target = destination === "more" ? document.querySelector<HTMLElement>(".work-more")
    : destination === "intro" ? document.querySelector<HTMLElement>(".intro-links a")
    : document.getElementById(destination);
  if (target) {
    if (!target.matches("a")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
  const y = savedPosition(route.entry);
  if (import.meta.env.DEV && y !== undefined)
    console.assert(Math.abs(scrollY - y) <= 1, "Home scroll restoration", y, scrollY);
}

async function changePage(next: Route) {
  const entering = next.page !== "home";
  const unlock = lockDive(entering);
  const outgoing = current.page === "work" ? home.current!.work : null;
  outgoing?.querySelector<HTMLDialogElement>("dialog[open]")?.close();
  try {
    if (current.page === "about") about.current!.stop();
    else home.current!.stop();

    if (next.page === "about") {
      About = (await import("./About")).About;
      render();
      show("about", false);
    }
    const coldHome = !Home ? import("./Home") : null;
    const viaAbout = current.page === "about" || next.page === "about";
    // A transfer between About and Work uses one sweep, with the modal
    // entering or leaving the top layer only at full coverage.
    await dive(viaAbout ? next.page === "about" : entering, async () => {
      outgoing?.close();
      if (next.page === "about") {
        selectAbout(true);
        about.current!.reset(next.entry.scroll);
        return;
      }
      if (coldHome) {
        Home = (await coldHome).Home;
        render();
        show("home-view", false);
        await home.current!.ready;
      }
      selectAbout(false);
      restoreHome(next);
      if (next.page === "work") showWork(next);
    }, viaAbout ? undefined : home.current!.work, viaAbout ? outgoing : null);

    if (current.page === "about") {
      About = undefined;
      render();
      views.c = 0;
    }
  } finally {
    unlock();
  }
  if (next.page === "about") about.current!.start();
  if (next.page === "home") resumeHome(next);
}

// Fade each dialog against its paper backdrop. The list stays mounted at its
// scroll position, and closing a direct project link uses the same motion.
async function animateWork(route: Route, entering: boolean) {
  const dialog = route.project ? document.getElementById("project-overlay") : home.current!.work;
  if (!dialog || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const offset = (route.project ? 1 : -1) * (entering ? 36 : 22);
  const rest = { opacity: 1, transform: "translateY(0)" };
  const away = { opacity: 0, transform: `translateY(${offset}px)` };
  const animation = dialog.animate(entering ? [away, rest] : [rest, away], {
    duration: entering ? 420 : 190,
    easing: entering ? "cubic-bezier(.18,.8,.22,1)" : "cubic-bezier(.45,0,.8,.5)",
  });
  await animation.finished;
}

async function applyRoute(next: Route) {
  updateTitle(next);
  const pageChanged = next.page !== current.page;
  const projectChanged = next.project !== current.project;
  // A project opened from the homepage can also link straight to All Work.
  const listTransition = current.project
    ? next.page === "work" && !next.project
    : current.page === "work" && !!next.project;
  if (listTransition) await animateWork(current, false);
  if (projectChanged && current.project)
    await home.current!.showProject(null, !pageChanged && !next.project && current.page === "home");
  if (pageChanged && !listTransition) await changePage(next);
  else if (listTransition && next.page === "home") {
    // Back from All Work to a gallery project restores its original opener.
    home.current!.work.close();
    restoreHome(next);
  }
  else if (next.page === "work" && !next.project && !home.current!.work.open) {
    home.current!.stop();
    showWork(next);
  }
  else if (!projectChanged && next.page === "home") restoreHome(next);
  if (projectChanged && next.project)
    await home.current!.showProject(next.project, !pageChanged && !current.project);
  if (listTransition) await animateWork(next, true);
  current = next;
}

// Back and Forward can arrive mid-animation. Finish the current sweep, then
// reconcile with the latest browser entry without pushing another one.
async function syncRoute() {
  if (busy) { pending = true; return; }
  busy = true;
  try {
    do {
      pending = false;
      await applyRoute(readRoute());
    } while (pending);
  } finally {
    busy = false;
  }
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
  updateTitle(current);
  if (directAbout) {
    selectAbout(true);
    const [page] = await Promise.all([import("./About"), fontsReady, document.fonts.load('500 16px "Project Geist"')]);
    About = page.About;
    render();
    revealDirectAbout();
    if (location.hash === "#contact") about.current!.reset(document.getElementById("about")!.scrollHeight);
    else if (current.entry.scroll) about.current!.reset(current.entry.scroll);
    about.current!.start();
    if (import.meta.env.DEV) console.assert(!Home && !host.querySelector(".sky, #work-gl"), "Deep link initialized WebGL");
  } else {
    const [page] = await Promise.all([import("./Home"), fontsReady]);
    Home = page.Home;
    render();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) void idle().then(prepareSweep);
    await home.current!.ready;
    // Open only one native dialog on a deep link. Browsers may dismiss
    // multiple dialogs opened without a user gesture with one Escape.
    if (current.page === "work" && !current.project) {
      home.current!.stop();
      showWork(current);
    }
    if (current.project) await home.current!.showProject(current.project, false);
  }
  busy = false;
  if (pending) void syncRoute();
}
void boot();
