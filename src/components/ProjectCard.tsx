import { RouteLink } from "./RouteLink";
import { projectUrl } from "../lib/routes";
import type { CSSProperties } from "react";
import type { Project } from "../data/projects";
export function ProjectCard({
  project,
  index,
  open,
}: {
  project: Project;
  index: number;
  open: (p: Project) => void;
}) {
  const aspect = project.aspect ?? ["16/10", "4/3", "3/4", "1"][index % 4];
  const widths: Record<string, number> = {
    "16/10": 44,
    "4/3": 32,
    "3/4": 26,
    "1": 22,
    "1/1": 22,
  };
  const style = {
    "--card-width": (widths[aspect] ?? 32) + "vw",
    "--aspect": aspect,
  } as CSSProperties;
  return (
    <RouteLink
      href={projectUrl(project)}
      className="project-card"
      style={style}
      data-slug={project.slug}
      data-face="(^o^)"
      navigate={() => open(project)}
    >
      <span className="project-frame">
        <img
          loading="eager"
          decoding="async"
          src={project.poster ?? project.cover}
          alt={project.coverAlt ?? ""}
          style={{ viewTransitionName: "cover-" + project.slug }}
        />
      </span>
      <span className="caption">
        <span className="caption-name">{project.title}</span>
        <span>{String(index + 1).padStart(2, "0")}.</span>
      </span>
      <span className="project-preview" aria-hidden="true">{project.description}</span>
    </RouteLink>
  );
}
