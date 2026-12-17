import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { site } from "../data/site";
import { layoutEvent, viewport } from "../lib/viewport";
import { VineGarden } from "./VineGarden";

function TitleContent({ panel }: { panel: HTMLElement }) {
  const lines = site.projectTitle;
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add({ reduce: "(prefers-reduced-motion:reduce)", [viewport.isTouch ? "always" : "all"]: "all" }, (ctx) => {
      const reduce = !!ctx.conditions?.reduce;
      const intro = document.querySelector<HTMLElement>(".intro-copy")!;
      const words = [...panel.querySelectorAll<HTMLElement>(".title-line")];
      const clamp = (x: number) => Math.min(1, Math.max(0, x));
      const ease = gsap.parseEase("power3.out");
      let start = .45;
      let vw = viewport.w;
      let boxes: { left: number; width: number; top: number; height: number }[] = [];
      function measure() {
        vw = viewport.w;
        boxes = words.map(word => {
          const rect = word.getBoundingClientRect();
          return { left: (vw - rect.width) / 2, width: rect.width, top: rect.top, height: rect.height };
        });
        if (viewport.isTouch) {
          // On short landscape screens wait for the last line of intro copy to clear.
          const section = intro.closest<HTMLElement>(".intro")!;
          const clearAt = (intro.offsetTop + intro.offsetHeight + 4 - boxes[0].top) / section.offsetHeight;
          start = Math.min(.9, Math.max(.45, clearAt));
        }
      }
      function progress(r: number, row: number) {
        const q = clamp((r - start) / (1 - start));
        return clamp((q - .06 * row) / (1 - .06 * row));
      }
      function offset(r: number, row: number) {
        return (vw - boxes[row].left) * (1 - ease(progress(r, row)));
      }
      function update() {
        const r = Number(panel.dataset.arrival ?? 0);
        const exit = Number(panel.dataset.exit ?? 0);
        panel.dataset.slide = String(progress(r, 1));
        words.forEach((word, row) => {
          const x = reduce ? 0 : offset(r, row);
          word.dataset.shift = String(x);
          word.style.transform = `translate3d(${x}px,0,0)`;
        });
        panel.style.visibility = exit >= 1 || (reduce && r < 1)
          ? "hidden" : "visible";
        panel.dispatchEvent(new Event("gardensync"));
      }
      function resize() {
        measure();
        update();
      }
      measure();
      if (import.meta.env.DEV && !reduce) {
        const section = intro.closest<HTMLElement>(".intro")!;
        const horizontal = !viewport.isTouch && vw >= 768;
        for (let row = 0; row < words.length; row++) {
          let previous = vw, entered = false;
          for (let i = 0; i < 60; i++) {
            const r = start - .02 + (1 - start + .02) * i / 59;
            const x = boxes[row].left + offset(r, row);
            const introRight = intro.offsetLeft + intro.offsetWidth - (horizontal ? r * vw : 0);
            const introBottom = intro.offsetTop + intro.offsetHeight - (horizontal ? 0 : r * section.offsetHeight);
            console.assert(x <= previous + .01, "Title moved away from center", row);
            if (!entered && x < vw - .01) {
              console.assert(x >= .9 * vw, "Title skipped its entrance", row);
              entered = true;
            }
            console.assert(x >= introRight || boxes[row].top >= introBottom || x >= vw - .01,
              "Title overlaps intro copy", row, r);
            previous = x;
          }
        }
      }
      panel.addEventListener("titleframe", update);
      window.addEventListener(layoutEvent, resize);
      update();
      return () => {
        panel.removeEventListener("titleframe", update);
        window.removeEventListener(layoutEvent, resize);
      };
    });
    return () => mm.revert();
  }, [panel]);
  const order = lines.map((line) => Array<number>(line.length));
  let index = 0;
  for (let back = 1; back <= Math.max(...lines.map((l) => l.length)); back++)
    lines.forEach((line, row) => {
      if (line.length >= back) order[row][line.length - back] = index++;
    });
  return (
    <VineGarden>
      <h2 id="project-title-heading" aria-label={lines.join(" ")}>
        {lines.map((line, row) => (
          <span className="title-line" key={row} aria-hidden="true">
            {[...line].map((letter, i) => (
              <span key={i} className="title-slot" data-order={order[row][i]}>
                <span className="title-letter" data-order={order[row][i]}>
                  {letter}
                </span>
              </span>
            ))}
          </span>
        ))}
      </h2>
    </VineGarden>
  );
}
export function ProjectTitle() {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => {
    setShown(true);
  }, []);
  return (
    <section
      ref={ref}
      className="panel title-panel"
      aria-labelledby="project-title-heading"
    >
      {shown && ref.current && <TitleContent panel={ref.current} />}
    </section>
  );
}
