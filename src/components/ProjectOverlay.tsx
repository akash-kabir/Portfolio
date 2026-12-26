import { useLayoutEffect, useRef } from "react";
import { coverDimensions, type Project } from "../data/projects";
import { ProjectGallery } from "./ProjectGallery";
import { RouteLink } from "./RouteLink";
import { SplitRoll } from "./SplitRoll";
import { mountProjectSkew } from "../lib/projectSkew";

function projectInfo(p: Project) {
  return (p.meta ?? [
    { label: "Year", value: p.year },
    { label: "Stack", value: p.stack?.join(", ") },
  ]).filter(row => row.value?.trim());
}

let checkedType = false;
function checkType(dialog: HTMLDialogElement) {
  if (checkedType || !dialog.open) return;
  checkedType = true;
  const size = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
  const table = dialog.querySelector(".project-info")!;
  const row = table.firstElementChild!.getBoundingClientRect().height;
  const keySize = size(table.querySelector("dt")!);
  const value = table.querySelector("dd")!;
  const valueSize = size(value);
  const paragraphs = Array.from(dialog.querySelectorAll(".project-section p"));
  const boxes = paragraphs.map(p => p.getBoundingClientRect());
  const aboutGap = boxes[0].top - table.getBoundingClientRect().bottom;
  const sectionGaps = boxes.slice(1).map((box, i) => box.top - boxes[i].bottom);
  const type = paragraphs.map(p => ({
    size: size(p), line: parseFloat(getComputedStyle(p).lineHeight), weight: getComputedStyle(p).fontWeight,
  }));

  // An empty inline-block's bottom sits on the actual first-line baseline.
  const marker = document.createElement("span");
  marker.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  function baseline(el: Element) {
    el.prepend(marker);
    const y = marker.getBoundingClientRect().bottom;
    marker.remove();
    return y;
  }
  const labels = Array.from(dialog.querySelectorAll(".project-section"), section => {
    const h = section.querySelector("h2")!;
    const first = section.querySelector("dt, p, li > span, li > a")!;
    const text = document.createRange();
    text.selectNodeContents(h);
    return {
      label: h.textContent, size: size(h), weight: getComputedStyle(h).fontWeight,
      gap: first.getBoundingClientRect().left - text.getBoundingClientRect().right,
      baselineDelta: baseline(h) - baseline(first),
    };
  });
  console.info("EduMate typography", { labels, row, keySize, valueSize, type, aboutGap, sectionGaps });
  if (innerWidth === 1918 && innerHeight === 1020 && devicePixelRatio === 1) {
    const small = (px: number) => px >= 13.5 && px <= 14.5;
    console.assert(labels.every(l => small(l.size) && l.weight === "500"
      && Math.abs(l.gap - 82) <= 2 && Math.abs(l.baselineDelta) <= 1),
      "EduMate label alignment", labels);
    console.assert(row >= 59 && row <= 63 && keySize === labels[0].size && valueSize === labels[0].size
      && size(dialog.querySelector(".project-links")!) === type[0].size
      && getComputedStyle(value).fontWeight === "500", "EduMate Info and Links sizing");
    console.assert(type.every(t => t.size >= 17 && t.size <= 17.3 && t.line >= 30
      && t.line <= 31 && t.weight === "500"), "EduMate paragraph sizing");
    console.assert(aboutGap >= 56 && aboutGap <= 72 && sectionGaps.every(g => g >= 80 && g <= 110),
      "EduMate section spacing");
  }
}

function observeLayout(dialog: HTMLDialogElement) {
  const bar = dialog.querySelector<HTMLElement>(".overlay-head")!;
  const images = dialog.querySelector<HTMLElement>(".project-images")!;
  const details = dialog.querySelector<HTMLElement>(".project-details")!;
  const page = details.parentElement!;
  const allWork = bar.querySelector("a")!;
  const title = details.querySelector("h1")!;
  const cap = title.querySelector<HTMLElement>(".cap-marker")!;
  let width = 0;
  function fitTitle(available: number) {
    width = available;
    title.style.fontSize = "100px";
    const ratio = title.getBoundingClientRect().width / 100;
    title.style.fontSize = `min(${available / ratio}px, clamp(96px, 10.4vw, 200px))`;
    // The baseline-aligned marker measures the actual cap inset of this font.
    const inset = cap.getBoundingClientRect().top - title.getBoundingClientRect().top;
    dialog.style.setProperty("--cap-inset", Math.max(0, inset) + "px");
  }
  function measure() {
    // Reclaim the centered page's outer margin without shifting the gallery.
    const offset = allWork.getBoundingClientRect().left - page.getBoundingClientRect().left;
    details.style.marginLeft = Math.min(0, offset) + "px";
    const available = details.getBoundingClientRect().width;
    if (!available) return;
    if (available !== width) fitTitle(available);
    const leftHeight = details.getBoundingClientRect().height;
    dialog.style.setProperty("--bar-h", bar.getBoundingClientRect().height + "px");
    dialog.style.setProperty("--left-h", leftHeight + "px");
    dialog.style.setProperty("--view-h", dialog.clientHeight + "px");
    dialog.toggleAttribute("data-can-pin", images.getBoundingClientRect().height > leftHeight);
  }
  // Toolbar changes can resize the dialog without changing the title width.
  measure();
  void document.fonts.ready.then(() => {
    if (dialog.open) {
      width = 0;
      measure();
      if (import.meta.env.DEV && title.textContent === "EduMate") checkType(dialog);
    }
  });
  const observer = new ResizeObserver(measure);
  for (const element of [bar, details, title, dialog, images])
    observer.observe(element, { box: "border-box" });
  return () => observer.disconnect();
}

export function ProjectOverlay({
  p,
  showAll,
  close,
}: {
  p: Project;
  showAll: () => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const info = projectInfo(p);
  const cover = coverDimensions[p.cover];
  const sections = [{ label: "About", body: p.description }, ...(p.sections ?? [])];
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // Start on the named dialog so the first Tab reaches All Work.
    dialog.focus({ preventScroll: true });
    dialog.scrollTop = 0;
    const disconnect = observeLayout(dialog);
    const stopSkew = mountProjectSkew(dialog);
    return () => {
      stopSkew();
      disconnect();
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      id="project-overlay"
      data-lenis-prevent
      className="overlay"
      aria-labelledby="project-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="overlay-content">
        <header className="overlay-head">
          <RouteLink href="/work" navigate={showAll} aria-label="All Work">
            <SplitRoll text="All Work" />
          </RouteLink>
          <button onClick={close} aria-label="Close">
            <SplitRoll text="Close ×" />
          </button>
        </header>
        <article className="project-page" aria-labelledby="project-title">
          <div className="project-details">
            <h1 id="project-title"><span className="cap-marker" aria-hidden="true" />{p.title}</h1>
            {info.length > 0 && (
              <section className="project-section">
                <h2>Info</h2>
                <dl className="project-info">
                  {info.map(({ label, value }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {sections.map(({ label, body }) =>
              body && (
                <section className="project-section" key={label}>
                  <h2>{label}</h2>
                  <p>{body}</p>
                </section>
              )
            )}
            {p.links.length > 0 && (
              <section className="project-section">
                <h2>Links</h2>
                <ul className="project-links">
                  {p.links.map(({ label, state = "live", url }) => (
                    <li key={label}>
                      {state === "live" && url.trim() ? (
                        <a href={url.trim()} target="_blank" rel="noopener noreferrer">{label} ↗</a>
                      ) : (
                        <span aria-disabled="true">{label}, coming soon</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <div className="project-images image-stack">
            <img
              className="project-hero"
              src={p.cover}
              alt={p.coverAlt ?? p.title + " — gallery view 1"}
              width={cover?.width}
              height={cover?.height}
              loading="eager"
              decoding="async"
              style={{ viewTransitionName: "cover-" + p.slug }}
            />
            {p.gallery?.length ? <ProjectGallery images={p.gallery} /> : null}
          </div>
        </article>
      </div>
    </dialog>
  );
}
