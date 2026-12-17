import { fontsReady, warmup, warmupState, reveal } from "./lib/warmup";
import { Preloader } from "./components/Preloader";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";

import { cardPointer, Cursor, sectionFaces, setFace } from "./components/Cursor";
import { HeroName } from "./components/HeroName";
import { ProjectTitle } from "./components/ProjectTitle";
import { PaperReveal } from "./components/PaperReveal";
import { Intro } from "./components/Intro";
import { SkyClouds } from "./components/SkyClouds";
import { WorkGrid } from "./components/WorkGrid";
import { ProjectOverlay } from "./components/ProjectOverlay";
import { ContactReveal } from "./components/ContactReveal";
import { useLenis, panels } from "./hooks/useLenis";
import type { Project } from "./data/projects";
import "./styles/tokens.css";
import "./styles/site.css";

function App() {
  const [project, setProject] = useState<Project | null>(null);
  const section = useRef(0),
    face = useRef(""),
    notice = useRef("");
  const paintCursor = () => {
    setFace(notice.current || face.current || sectionFaces[section.current]);
  };
  const opener = useRef<HTMLElement | null>(null);

  const update = useCallback((p: number) => {
    if (warmupState.priming) return;

    section.current = Math.max(0, Math.min(3, Math.round(p)));
    paintCursor();
  }, []);
  const { go, engine, workCards } = useLenis(update);
  useEffect(() => {
    void warmup();
  }, []);
  function navigate(i: number) {
    go(i);
    history.replaceState(null, "", "#" + panels[i]);
  }
  useEffect(() => {
    let frame = 0;
    function alignHash() {
      const index = panels.indexOf(location.hash.slice(1));
      if (index < 0) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        engine.current?.resize();
        go(index, true);
      });
    }
    if (document.readyState === "complete") alignHash();
    else window.addEventListener("load", alignHash, { once: true });
    window.addEventListener("hashchange", alignHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("load", alignHash);
      window.removeEventListener("hashchange", alignHash);
    };
  }, []);
  function toggle(p: Project | null) {
    if (p) opener.current = document.activeElement as HTMLElement;
    const apply = () => {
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
      <Preloader />
      <SkyClouds />
      <PaperReveal />
      <ProjectTitle />
      <canvas id="work-gl" aria-hidden="true" />
      <main className="world">
        <div className="track">
          <HeroName />
          <Intro />
          <div className="panel" id="selected" aria-hidden="true" />
          <WorkGrid open={toggle} />
          <div id="contact-space" className="contact-space" aria-hidden="true" />
        </div>
      </main>
      <ContactReveal
        go={navigate}
        notify={(s) => {
          notice.current = s;
          paintCursor();
        }}
      />
      <Cursor />
      {project && <ProjectOverlay p={project} close={() => toggle(null)} />}
    </div>
  );
}
setTimeout(reveal, 1500);
void fontsReady.finally(() =>
  createRoot(document.getElementById("root")!).render(<App />),
);

if (import.meta.env.DEV && new URLSearchParams(location.search).has("perf"))
  void import("./lib/perf").then((m) => m.mountPerf());
