import { RouteLink } from "./RouteLink";
import { projectUrl } from "../lib/routes";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import type Lenis from "lenis";
import { createPageScroll, scrollToEdge } from "../lib/pageScroll";
import { allProjects, projects, type Project } from "../data/projects";
import { PageHeader, type Destination } from "./PageHeader";
import { setTheme, views } from "../lib/views";
import { ProjectCard } from "./ProjectCard";
import { SplitRoll } from "./SplitRoll";
import { PageContact, useContactProgress } from "./ContactSection";
import { CONTACT_START_AT_CONTENT_BOTTOM } from "../lib/contactMotion";
import { layoutEvent, viewport } from "../lib/viewport";

function MoreLine({ text }: { text: string }) {
  return (
    <span className="more-line" aria-hidden="true">
      {Array.from(text, (letter, i) => (
        <span key={i} style={{ transitionDelay: i * 16 + "ms" }}>
          {letter === "." ? <i style={{ animationDelay: i * 160 + "ms" }}>.</i> : letter}
        </span>
      ))}
    </span>
  );
}

type OpenProject = (p: Project) => void;

export function WorkGrid({ open, showAll }: { open: OpenProject; showAll: () => void }) {
  return (
    <section className="work" id="work" aria-label="Selected projects">
      <div className="gallery">
        {projects.map((project, i) => (
          <ProjectCard
            key={project.slug}
            project={project}
            index={i}
            open={open}
          />
        ))}
      </div>
      <RouteLink href="/work" className="work-more" navigate={showAll}
        aria-label="View all work" aria-haspopup="dialog" data-face="(^o^)">
        <MoreLine text="And more..." />
        <MoreLine text="View all work ↗" />
      </RouteLink>
    </section>
  );
}

function WorkRow({ project, open }: { project: Project; open: OpenProject }) {
  const [trailing, setTrailing] = useState(false);
  const release = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(release.current), []);

  // Start the hold on entry so losing :hover can't reverse a partial entrance.
  function holdPreview() {
    if (!matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    clearTimeout(release.current);
    setTrailing(true);
  }

  function releasePreview() {
    clearTimeout(release.current);
    release.current = window.setTimeout(() => setTrailing(false), 450);
  }

  return (
    <li>
      <RouteLink href={projectUrl(project)} data-slug={project.slug} navigate={() => open(project)}
        aria-label={`${project.year}, ${project.title}, ${project.category}`}
        data-trailing={trailing || undefined}
        onPointerEnter={event => { if (event.pointerType !== "touch") holdPreview(); }}
        onPointerLeave={event => { if (event.pointerType !== "touch") releasePreview(); }}>
        <time dateTime={project.year}><SplitRoll text={project.year} /></time>
        <span className="work-name"><SplitRoll text={project.title} /></span>
        <span className="work-type"><SplitRoll text={project.category} /></span>
        <img className="work-preview" loading="lazy" src={project.poster ?? project.cover}
          alt="" draggable={false} />
      </RouteLink>
    </li>
  );
}

export function WorkIndex({ ref, projectOpen, open, navigate, close, notify }: {
  ref: RefObject<HTMLDialogElement | null>; open: OpenProject; navigate: (to: Destination) => void; close: () => void;
  projectOpen: boolean;
  notify: (s: string) => void;
}) {
  const menu = useRef<HTMLDialogElement>(null);
  const scroll = useRef<Lenis | null>(null);
  const progress = useContactProgress();
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState<Destination>("work");

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const list = dialog.querySelector<HTMLElement>(".work-index-content")!;
    const runway = dialog.querySelector<HTMLElement>(".contact-runway")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let start = 0, distance = 1, last = -1;
    function tick(time: number, ms: number) {
      if (!dialog.open || views.phase !== "idle") return;
      scroll.current?.raf(time * 1000);
      progress.tick(ms);
    }
    function paint() {
      if (!dialog.open) return;
      const y = dialog.scrollTop;
      const c = Math.max(0, Math.min(1, (y - start) / distance));
      progress.setEdge(CONTACT_START_AT_CONTENT_BOTTOM * viewport.svh + start - y);
      if (last === c) return;
      progress.paint(c);
      if (last < 0 || (last >= .55) !== (c >= .55)) {
        setCurrent(c >= .55 ? "contact" : "work");
        if (!menu.current?.open) setTheme(c >= .55 ? "#5d74cb" : "#f7f7f7");
      }
      last = c;
    }
    function disconnect() {
      gsap.ticker.remove(tick);
      scroll.current?.destroy();
      scroll.current = null;
      dialog.removeEventListener("scroll", paint);
    }
    function measure() {
      // The dialog stays in the DOM for page transitions. Only prepare its
      // contact canvases when it is open and has measurable dimensions.
      setVisible(dialog.open);
      if (!dialog.open || projectOpen) {
        disconnect();
        last = -1;
        return;
      }
      start = runway.offsetTop;
      distance = Math.max(1, dialog.scrollHeight - dialog.clientHeight - start);
      if (reduce.matches) {
        if (scroll.current) disconnect();
        dialog.addEventListener("scroll", paint, { passive: true });
      } else if (!scroll.current) {
        dialog.removeEventListener("scroll", paint);
        const engine = scroll.current = createPageScroll(dialog, list);
        if (menu.current?.open) engine.stop();
        engine.on("scroll", paint);
        gsap.ticker.add(tick);
      } else scroll.current.resize();
      paint();
    }
    const observer = new ResizeObserver(measure);
    observer.observe(dialog);
    observer.observe(list);
    reduce.addEventListener("change", measure);
    window.addEventListener(layoutEvent, measure);
    return () => {
      observer.disconnect();
      reduce.removeEventListener("change", measure);
      window.removeEventListener(layoutEvent, measure);
      disconnect();
    };
  }, [progress, ref, projectOpen]);

  function navigateWork(to: Destination) {
    const dialog = ref.current!;
    if (to === "home" || to === "about" || (to === "work" && dialog.scrollTop <= 1))
      return navigate(to);
    if (to === "work" && location.hash === "#contact")
      history.replaceState(history.state, "", location.pathname + location.search);
    scrollToEdge(dialog, scroll.current, to === "contact");
  }

  function openFromList(project: Project) {
    scroll.current?.reset();
    open(project);
  }

  return (
    <dialog ref={ref} className="overlay work-index" aria-labelledby="work-index-title"
      data-lenis-prevent onCancel={event => { event.preventDefault(); close(); }}>
      <PageHeader page="work" current={current} menu={menu} navigate={navigateWork}
        onMenuOpen={() => scroll.current?.stop()}
        onMenuClose={() => {
          scroll.current?.start();
          if (views.view === "home" && ref.current?.open) setTheme(current === "contact" ? "#5d74cb" : "#f7f7f7");
        }} />
      <div className="work-index-content">
        <h1 id="work-index-title" tabIndex={-1}><span>All</span>{" "}<span>Work</span></h1>
        <ol role="list">
          {allProjects.map(project => <WorkRow key={project.slug} project={project} open={openFromList} />)}
        </ol>
      </div>
      <PageContact page="work" active={visible} progress={progress} notify={notify} />
    </dialog>
  );
}
