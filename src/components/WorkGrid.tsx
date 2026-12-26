import { RouteLink } from "./RouteLink";
import { projectUrl } from "../lib/routes";
import { useEffect, useRef, useState, type Ref } from "react";
import { allProjects, projects, type Project } from "../data/projects";
import { PageHeader, type Destination } from "./PageHeader";
import { setTheme, views } from "../lib/views";
import { ProjectCard } from "./ProjectCard";
import { SplitRoll } from "./SplitRoll";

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

export function WorkIndex({ ref, open, navigate, close }: {
  ref: Ref<HTMLDialogElement>; open: OpenProject; navigate: (to: Destination) => void; close: () => void;
}) {
  const menu = useRef<HTMLDialogElement>(null);
  return (
    <dialog ref={ref} className="overlay work-index" aria-labelledby="work-index-title"
      data-lenis-prevent onCancel={event => { event.preventDefault(); close(); }}>
      <PageHeader page="work" current="work" menu={menu} navigate={navigate}
        onMenuClose={() => { if (views.view === "home") setTheme("#f7f7f7"); }} />
      <div className="work-index-content">
        <h1 id="work-index-title" tabIndex={-1}><span>All</span>{" "}<span>Work</span></h1>
        <ol role="list">
          {allProjects.map(project => <WorkRow key={project.slug} project={project} open={open} />)}
        </ol>
      </div>
    </dialog>
  );
}
