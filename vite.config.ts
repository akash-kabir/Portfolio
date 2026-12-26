import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { allProjects, projectAliases } from "./src/data/projects";

// Static hosts can serve a direct link even without support for _redirects.
function routePages(): Plugin {
  return {
    name: "portfolio-route-pages",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset") this.error("Missing portfolio entry page");
      const slugs = [...allProjects.map(p => p.slug), ...Object.keys(projectAliases)];
      const paths = ["about", "work", ...slugs.map(slug => "work/" + slug)];
      for (const path of paths) {
        this.emitFile({ type: "asset", fileName: path + "/index.html", source: index.source });
      }
    },
  };
}

export default defineConfig({ plugins: [react(), tailwind(), routePages()] });
