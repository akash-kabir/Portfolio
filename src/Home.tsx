import { warmup, warmupState } from "./lib/warmup";
import { useCallback, useEffect, useRef, useState, useImperativeHandle, useSyncExternalStore, type Ref } from "react";
import { directAbout, views } from "./lib/views";
import { viewport } from "./lib/viewport";
import { flushSync } from "react-dom";

import { cardPointer, sectionFaces, setFace } from "./components/Cursor";
import { HeroName } from "./components/HeroName";
import { ProjectTitle } from "./components/ProjectTitle";
import { PaperReveal } from "./components/PaperReveal";
import { Intro } from "./components/Intro";
import { SkyClouds } from "./components/SkyClouds";
import { WorkGrid, WorkIndex } from "./components/WorkGrid";
import { ProjectOverlay } from "./components/ProjectOverlay";
import { ContactSection, useContactProgress } from "./components/ContactSection";
import { useLenis } from "./hooks/useLenis";
import type { Project } from "./data/projects";
import { initialRoute, savedPosition, type Panel } from "./lib/routes";
import type { Destination } from "./components/PageHeader";


const wide = matchMedia("(min-width: 768px)");
function watchWidth(update: () => void) {
  wide.addEventListener("change", update);
  return () => wide.removeEventListener("change", update);
}
export type HomeHandle = {
  work: HTMLDialogElement;
  showProject: (p: Project | null, animate: boolean) => Promise<void>;
  stop: () => void;
  restore: (position: number | undefined, panel?: Panel) => void;
  start: () => void;
  ready: Promise<void>;
};

export function Home({ ref, navigate, preload, openProject, close }: {
  ref: Ref<HomeHandle>; navigate: (to: Destination) => void; preload: () => void;
  openProject: (project: Project) => void; close: () => void;
}) {
  const horizontal = useSyncExternalStore(watchWidth, () => wide.matches && !viewport.isTouch);
  const progress = useContactProgress();
  const [ready] = useState(() => {
    let resolve!: () => void;
    const promise = new Promise<void>(done => { resolve = done; });
    return { promise, resolve };
  });
  const [project, setProject] = useState<Project | null>(null);
  const section = useRef(0),
    face = useRef(""),
    notice = useRef("");
  const paintCursor = () => {
    if (views.view !== "home" || views.phase !== "idle") return;
    setFace(notice.current || face.current || sectionFaces[section.current]);
  };
  const notify = (text: string) => {
    notice.current = text;
    paintCursor();
  };
  const opener = useRef<HTMLElement | null>(null);
  const indexDialog = useRef<HTMLDialogElement>(null);

  const update = useCallback((p: number) => {
    if (warmupState.priming) return;

    section.current = Math.max(0, Math.min(3, Math.round(p)));
    paintCursor();
  }, []);
  const { go, engine, workCards, settle } = useLenis(update, progress);
  useImperativeHandle(ref, () => ({
    ready: ready.promise,
    work: indexDialog.current!,
    showProject,
    stop() { engine.current?.stop(); settle.current(); },
    restore(position, panel) {
      engine.current?.resize();
      if (panel) go(panel, true);
      else if (position === undefined) go("intro", true);
      else engine.current?.scrollTo(position, { immediate: true, force: true });
      settle.current();
      if (import.meta.env.DEV) progress.resize();
    },
    start() {
      engine.current?.start();
      face.current = "";
      paintCursor();
    },
  }));
  useEffect(() => {
    void warmup(() => {
      engine.current?.resize();
      const position = savedPosition(initialRoute.entry);
      if (position !== undefined) engine.current?.scrollTo(position, { immediate: true, force: true });
      else {
        const panel = directAbout ? "intro" : initialRoute.page === "work" || initialRoute.project
          ? "work" : initialRoute.entry.panel ?? "home";
        go(panel, true);
      }
    }).then(ready.resolve);
  }, []);
  async function showProject(p: Project | null, animate: boolean) {
    if (p) {
      const container = indexDialog.current?.open ? indexDialog.current : document.getElementById("work");
      opener.current = container?.querySelector<HTMLElement>(`[data-slug="${p.slug}"]`) ?? null;
    }
    const apply = () => {
      if (p) {
        engine.current?.stop();
        document.body.style.overflow = "hidden";
      } else {
        if (!indexDialog.current?.open) engine.current?.start();
        document.body.style.overflow = "";
      }
      workCards.current?.overlay(p?.slug);
      flushSync(() => setProject(p));
      if (!p) opener.current?.focus({ preventScroll: true });
    };
    if (!animate || indexDialog.current?.open || !document.startViewTransition || matchMedia("(prefers-reduced-motion:reduce)").matches) {
      apply();
      return;
    }
    // Give the browser a named DOM image for the WebGL end of the transition.
    const cards = workCards.current;
    const source = p && cards?.snapshot(p.slug);
    let destination: HTMLImageElement | undefined;
    const transition = document.startViewTransition(() => {
      source?.remove();
      apply();
      if (!p && project) destination = cards?.snapshot(project.slug);
    });
    try {
      await transition.finished;
    } finally {
      source?.remove();
      destination?.remove();
    }
  }
  return (
    <div
      id="home-view"
      className={project ? "show-project" : ""}
      onPointerOver={(e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>(
          "[data-face],a,button",
        );
        const card = cardPointer.matches && e.pointerType !== "touch" && el?.classList.contains("project-card");
        face.current = card ? "" : el?.dataset.face ?? (el ? "(^_^)" : "");
        paintCursor();
      }}
    >
      <SkyClouds />
      <PaperReveal />
      <ProjectTitle />
      <canvas id="work-gl" aria-hidden="true" />
      <main className="world">
        <div className="track">
          <HeroName />
          <Intro open={() => navigate("about")} preload={preload} />
          <div className="panel" id="selected" aria-hidden="true" />
          <WorkGrid open={openProject} showAll={() => navigate("work")} />
          <div id="contact-space" className="contact-space" aria-hidden="true" />
        </div>
      </main>
      <ContactSection axis={horizontal ? "x" : "y"} progress={progress}
        onBackToTop={() => { go("home"); history.replaceState(null, "", "/"); }}
        notify={notify}
      />
      <WorkIndex ref={indexDialog} projectOpen={!!project} open={openProject} navigate={navigate} close={close} notify={notify} />
      {project && <ProjectOverlay key={project.slug} p={project} showAll={() => navigate("work")} close={close} />}
    </div>
  );
}
if (import.meta.env.DEV && new URLSearchParams(location.search).has("perf"))
  void import("./lib/perf").then((m) => m.mountPerf());
