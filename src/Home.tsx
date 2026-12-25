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
import { WorkGrid } from "./components/WorkGrid";
import { ProjectOverlay } from "./components/ProjectOverlay";
import { ContactSection, useContactProgress } from "./components/ContactSection";
import { useLenis, panels } from "./hooks/useLenis";
import { projects, type Project } from "./data/projects";


const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
const saved = !directAbout && navigation?.type === "reload" ? history.state?.portfolioProject : null;
const restored = projects.find(p => p.slug === saved?.slug) ?? null;

const wide = matchMedia("(min-width: 768px)");
function watchWidth(update: () => void) {
  wide.addEventListener("change", update);
  return () => wide.removeEventListener("change", update);
}
export type HomeHandle = {
  stop: () => void;
  restore: (position: number | undefined, panel?: "home" | "work") => void;
  start: () => void;
  ready: Promise<void>;
};

export function Home({ ref, open, preload }: {
  ref: Ref<HomeHandle>; open: () => void; preload: () => void;
}) {
  const horizontal = useSyncExternalStore(watchWidth, () => wide.matches && !viewport.isTouch);
  const progress = useContactProgress();
  const [ready] = useState(() => {
    let resolve!: () => void;
    const promise = new Promise<void>(done => { resolve = done; });
    return { promise, resolve };
  });
  const [project, setProject] = useState<Project | null>(restored);
  const section = useRef(0),
    face = useRef(""),
    notice = useRef("");
  const paintCursor = () => {
    if (views.view !== "home" || views.phase !== "idle") return;
    setFace(notice.current || face.current || sectionFaces[section.current]);
  };
  const opener = useRef<HTMLElement | null>(null);

  const update = useCallback((p: number) => {
    if (warmupState.priming) return;

    section.current = Math.max(0, Math.min(3, Math.round(p)));
    paintCursor();
  }, []);
  const { go, engine, workCards, settle } = useLenis(update, progress);
  useImperativeHandle(ref, () => ({
    ready: ready.promise,
    stop() { engine.current?.stop(); settle.current(); },
    restore(position, panel) {
      engine.current?.resize();
      if (panel) go(panels.indexOf(panel), true);
      else if (position === undefined) go(1, true);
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
  function navigate(i: number) {
    go(i);
    history.replaceState(null, "", "#" + panels[i]);
  }
  useEffect(() => {
    let frame = 0;
    function alignHash() {
      if (views.phase !== "idle" || views.view !== "home") return;
      const index = panels.indexOf(location.hash.slice(1));
      if (index < 0) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        engine.current?.resize();
        go(index, true);
      });
    }
    void warmup(() => {
      const index = panels.indexOf(location.hash.slice(1));
      engine.current?.resize();
      if (restored) {
        // Restore the gallery behind the new dialog, never its internal scroll.
        if (saved.width === innerWidth && saved.height === innerHeight && Number.isFinite(saved.y))
          engine.current?.scrollTo(saved.y, { immediate: true, force: true });
        else go(panels.indexOf("work"), true);
        opener.current = document.querySelector(`.project-card[data-slug="${restored.slug}"]`);
        engine.current?.stop();
        document.body.style.overflow = "hidden";
        workCards.current?.overlay(restored.slug);
      } else go(directAbout ? 1 : Math.max(0, index), true);
    }).then(ready.resolve);
    window.addEventListener("hashchange", alignHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", alignHash);
    };
  }, []);
  function toggle(p: Project | null) {
    if (p) opener.current = document.activeElement as HTMLElement;
    const apply = () => {
      history.replaceState({
        ...history.state,
        portfolioProject: p ? { slug: p.slug, y: scrollY, width: innerWidth, height: innerHeight } : null,
      }, "");
      if (p) {
        engine.current?.stop();
        document.body.style.overflow = "hidden";
      } else {
        engine.current?.start();
        document.body.style.overflow = "";
      }
      workCards.current?.overlay(p?.slug);
      flushSync(() => setProject(p));
      if (!p) opener.current?.focus({ preventScroll: true });
    };
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion:reduce)").matches) {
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
    void transition.finished.finally(() => {
      source?.remove();
      destination?.remove();
    });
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
          <Intro open={open} preload={preload} />
          <div className="panel" id="selected" aria-hidden="true" />
          <WorkGrid open={toggle} />
          <div id="contact-space" className="contact-space" aria-hidden="true" />
        </div>
      </main>
      <ContactSection axis={horizontal ? "x" : "y"} progress={progress}
        onBackToTop={() => navigate(0)}
        notify={(s) => {
          notice.current = s;
          paintCursor();
        }}
      />
      {project && <ProjectOverlay p={project} close={() => toggle(null)} />}
    </div>
  );
}
if (import.meta.env.DEV && new URLSearchParams(location.search).has("perf"))
  void import("./lib/perf").then((m) => m.mountPerf());
