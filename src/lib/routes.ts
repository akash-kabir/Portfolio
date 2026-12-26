import { allProjects, projectAliases, type Project } from "../data/projects";

export type Page = "home" | "about" | "work";
export type Panel = "home" | "intro" | "selected" | "work" | "more" | "contact";
type Position = { y: number; width: number; height: number };
type Entry = {
  from?: Page;
  home?: Position;
  scroll?: number;
  panel?: Panel;
};
export type Route = { page: Page; project?: Project; entry: Entry };

export const projectUrl = (project: Project) => "/work/" + project.slug;

export function readRoute(): Route {
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const entry: Entry = history.state?.portfolio ?? {};
  if (path === "/about" || (path === "/" && location.hash === "#about")) {
    if (path !== "/about" || location.pathname !== path)
      history.replaceState(history.state, "", "/about" + location.search);
    return { page: "about", entry };
  }
  if (path === "/work" || path.startsWith("/work/")) {
    const slug = path.slice("/work/".length);
    const project = allProjects.find(p => p.slug === (projectAliases[slug] ?? slug));
    const canonical = project ? projectUrl(project) : "/work";
    if (location.pathname !== canonical)
      history.replaceState(history.state, "", canonical + location.search);
    // A shared project link closes to All Work. A gallery click returns to the card.
    return { page: project && entry.from === "home" ? "home" : "work", project, entry };
  }
  const hash = location.hash.slice(1);
  const panel = (["home", "intro", "selected", "work", "more", "contact"] as const).find(p => p === hash);
  return { page: "home", entry: { ...entry, panel: panel ?? entry.panel } };
}

export function savedPosition(entry: Entry) {
  const pos = entry.home;
  return pos && pos.width === innerWidth && pos.height === innerHeight ? pos.y : undefined;
}

export function visit(current: Route, path: string, panel?: Panel) {
  const home = current.page === "about" ? current.entry.home
    : { y: scrollY, width: innerWidth, height: innerHeight };
  const scroller = document.querySelector(current.page === "about" ? "#about" : ".work-index");
  const scroll = current.page === "home" ? undefined : scroller?.scrollTop;
  const saved = { ...current.entry, home, scroll };
  history.replaceState({ ...history.state, portfolio: saved }, "");
  const entry: Entry = { from: current.page, panel, home: panel ? undefined : home };
  if (current.page === "work" && path.startsWith("/work/")) entry.scroll = scroll;
  history.pushState({ portfolio: entry }, "", path);
}
function readInitialRoute(): Route {
  const route = readRoute();
  if (!document.documentElement.classList.contains("reloading")) return route;

  // Reset only the visible page. A project's offsets belong to the gallery
  // or list behind it, and the project dialog always opens at the top.
  const entry = { ...route.entry };
  if (!route.project) {
    delete entry.scroll;
    delete entry.panel;
    if (route.page === "home") delete entry.home;
  }
  history.replaceState({ ...history.state, portfolio: entry }, "", location.pathname + location.search);
  return { ...route, entry };
}

export const initialRoute = readInitialRoute();
