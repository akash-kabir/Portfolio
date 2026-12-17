import { projects, type Project } from "../data/projects";
import { ProjectCard } from "./ProjectCard";
export function WorkGrid({ open }: { open: (p: Project) => void }) {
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
    </section>
  );
}
