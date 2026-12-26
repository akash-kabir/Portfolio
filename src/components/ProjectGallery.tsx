import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import type { GalleryImage, GalleryPhoneVideo } from "../data/projects";
import { PhoneVideo } from "./PhoneVideo";

function Lightbox({ images, start, close }: {
  images: GalleryImage[];
  start: number;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(start);
  const image = images[index];
  const step = (delta: number) => setIndex(i => (i + delta + images.length) % images.length);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-label={image.alt}
      className="project-lightbox"
      data-lenis-prevent
      onCancel={event => {
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      onKeyDown={event => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          step(event.key === "ArrowLeft" ? -1 : 1);
        } else if (event.key === "Tab") {
          const buttons = event.currentTarget.querySelectorAll("button");
          const first = buttons[0], last = buttons[buttons.length - 1];
          if (document.activeElement === (event.shiftKey ? first : last)) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
          }
        }
      }}
      onTouchStart={event => {
        const point = event.touches[0];
        touch.current = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchEnd={event => {
        const from = touch.current;
        touch.current = null;
        if (!from) return;
        const point = event.changedTouches[0];
        const dx = point.clientX - from.x;
        if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(point.clientY - from.y))
          step(dx < 0 ? 1 : -1);
      }}
    >
      <button type="button" autoFocus onClick={close}>Close ×</button>
      <div className="lightbox-image" aria-live="polite">
        <div style={{
          width: `min(100cqw, ${100 * image.width / image.height}cqh)`,
          backgroundColor: image.matte,
        }}>
          <img src={image.src} alt={image.alt} width={image.width} height={image.height}
            style={{ mixBlendMode: image.matte ? "darken" : undefined }} />
        </div>
      </div>
      <div className="lightbox-controls">
        {images.length > 1 && <button type="button" aria-label="Previous image" onClick={() => step(-1)}>←</button>}
        {images.length > 1 && <button type="button" aria-label="Next image" onClick={() => step(1)}>→</button>}
      </div>
    </dialog>
  );
}

export function ProjectGallery({ images }: { images: (GalleryImage | GalleryPhoneVideo)[] }) {
  const stills = images.filter((item): item is GalleryImage => item.type !== "phone-video");
  const wall = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const section = wall.current!;
    const dialog = section.closest("dialog")!;
    // A native modal paints above the page's cursor. Reuse the same pill inside it.
    const cursor = document.querySelector<HTMLElement>(".cursor");
    const parent = cursor?.parentElement;
    if (cursor && matchMedia("(hover: hover) and (pointer: fine)").matches)
      dialog.querySelector(".overlay-content")!.append(cursor);

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (!reduced.matches)
          gsap.fromTo(entry.target, { y: 40 }, { y: 0, duration: .7, ease: "power3.out", clearProps: "transform" });
      }
    }, { root: dialog });
    const items = section.querySelectorAll("figure");
    items.forEach(item => observer.observe(item));
    return () => {
      observer.disconnect();
      gsap.killTweensOf(items);
      if (cursor && dialog.contains(cursor)) parent?.append(cursor);
    };
  }, []);

  return (
    <section ref={wall} className="project-gallery" aria-label="Gallery">
      {images.map(image => image.type === "phone-video" ? (
        <PhoneVideo key={image.board.src} {...image} />
      ) : (
          <figure key={image.src} className={image.width / image.height < .85 ? "portrait" : undefined}>
            <button
              type="button"
              data-face="(^o^)"
              aria-haspopup="dialog"
              style={{ backgroundColor: image.matte }}
              onClick={event => {
                event.currentTarget.focus({ preventScroll: true });
                setOpen(stills.indexOf(image));
              }}
            >
              <img
                src={image.src}
                alt={image.alt}
                width={image.width}
                height={image.height}
                loading="lazy"
                decoding="async"
                style={{ mixBlendMode: image.matte ? "darken" : undefined }}
              />
            </button>
          </figure>
      ))}
      {open !== null && createPortal(
        <Lightbox images={stills} start={open} close={() => setOpen(null)} />,
        wall.current!.closest(".overlay-content")!,
      )}
    </section>
  );
}
