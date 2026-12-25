import { useCallback, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import signature from "./assets/kabir-signature.svg?raw";
import { TechStack } from "./components/TechStack";
import { site } from "./data/site";
import { setFace } from "./components/Cursor";
import { ContactSection, useContactProgress } from "./components/ContactSection";
import { CONTACT_START_AT_CONTENT_BOTTOM, ABOUT_CONTACT_SCROLL_LENGTH } from "./lib/contactMotion";
import { layoutEvent, viewport } from "./lib/viewport";
import { bindStickerDrag } from "./lib/stickerDrag";
import { views, setTheme } from "./lib/views";
import "./styles/about.css";

const { name, greeting, intro, portrait, proficiency, interests } = site.about;
const SHOW_SIGNATURE = false;
const destinations = {
  home: { title: "Home", note: "start" },
  about: { title: "About", note: "story" },
  work: { title: "Work", note: "selected" },
  contact: { title: "Contact", note: "hello" },
};
type Destination = keyof typeof destinations;

const MIN_SINGLE_LINE_SIZE = 88;

function fitName(heading: HTMLElement) {
  const words = Array.from(heading.querySelectorAll<HTMLElement>(".about-word"));
  heading.style.fontSize = "100px";
  words.forEach(word => word.style.fontSize = "");
  const widths = words.map(word => word.getBoundingClientRect().width);
  const width = heading.clientWidth - 2;
  // Measure the name and its em-based word gaps at the same reference size.
  const spaces = (words.length - 1) * parseFloat(getComputedStyle(heading).columnGap);
  const fittedSize = 100 * width / (widths.reduce((a,b) => a+b) + spaces);
  const stacked = fittedSize < MIN_SINGLE_LINE_SIZE;
  heading.classList.toggle("stacked", stacked);
  if (!stacked) {
    heading.style.fontSize = Math.min(260, fittedSize) + "px";
  } else {
    const sizes = widths.map(w => width * 100 / w);
    const available = viewport.svh - heading.nextElementSibling!.getBoundingClientRect().height
      - heading.closest("main")!.querySelector("header")!.offsetHeight - 86;
    const scale = Math.min(1, Math.max(270, available) / (.9 * sizes.reduce((a,b) => a+b)));
    words.forEach((word, i) => word.style.fontSize = sizes[i] * scale + "px");
  }
}

export type AboutHandle = { start(): void; stop(): void; reset(): void };

export function About({ ref, close }: { ref: Ref<AboutHandle>; close: (panel: "home" | "work") => void }) {
  const scroller = useRef<HTMLElement>(null);
  const interestList = useRef<HTMLUListElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState<Destination>("about");
  const progress = useContactProgress();
  const scroll = useRef<Lenis | null>(null);
  const active = useRef(false);
  const remeasure = useRef(() => {});
  const notice = useRef("");
  const hover = useRef("(o_o)");
  const stickerFace = useRef("");
  const dropTimer = useRef(0);
  const cursor = useCallback(() => {
    if (views.phase === "idle" && views.view === "about")
      setFace(notice.current || stickerFace.current || hover.current);
  }, []);

  const onStickerDrag = useCallback((held: boolean) => {
    clearTimeout(dropTimer.current);
    stickerFace.current = held ? "(•ᴗ•)" : "(^o^)";
    cursor();
    if (!held) dropTimer.current = window.setTimeout(() => {
      stickerFace.current = "";
      cursor();
    }, 520);
  }, [cursor]);

  useLayoutEffect(() => {
    const stickers = bindStickerDrag(interestList.current!, onStickerDrag);
    return () => stickers?.dispose();
  }, [onStickerDrag]);

  useImperativeHandle(ref, () => ({
    start() {
      active.current = true;
      scroll.current?.start();
      scroller.current!.querySelector("h1")!.focus({ preventScroll: true });
      cursor();
    },
    stop() {
      active.current = false;
      menu.current?.close();
      scroll.current?.stop();
    },
    reset() {
      scroller.current!.scrollTop = 0;
      scroll.current?.scrollTo(0, { immediate: true, force: true });
    },
  }));

  useLayoutEffect(() => {
    const wrapper = scroller.current!;
    const content = wrapper.querySelector<HTMLElement>(".about-content")!;
    const heading = content.querySelector("h1")!;
    const runway = content.querySelector<HTMLElement>(".about-runway")!;
    const frame = content.querySelector<HTMLElement>(".proficiency-portrait")!;
    const photo = frame.querySelector("img")!;
    const autograph = content.querySelector<HTMLElement>(".portrait-signature");
    const strokes = Array.from(autograph?.querySelectorAll<SVGPathElement>("path[data-duration]") ?? []);
    let writing: gsap.core.Timeline | undefined;
    let frameTop = 0, frameHeight = 1, lastShift = 0;
    const rows = Array.from(content.querySelectorAll<HTMLElement>("[data-rise]"));
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = matchMedia("(min-width: 768px)");
    const closeMenu = () => menu.current?.close();
    let start = 0, distance = 1, last = -1, zone = -1;
    let observer: IntersectionObserver | undefined;
    let mounted = true;

    function paint(y: number) {
      // Move the photo more slowly than its frame as it crosses the viewport.
      const travel = (y + viewport.svh - frameTop) / (viewport.svh + frameHeight);
      const shift = reduce.matches ? 0 : gsap.utils.clamp(-5, 5, (travel - .5) * 10);
      if (shift !== lastShift) {
        photo.style.transform = `translate3d(0, ${shift}%, 0)`;
        lastShift = shift;
      }
      const c = Math.max(0, Math.min(1, (y - start) / distance));
      if (c !== last || Math.abs(y - start) < .04 * viewport.svh)
        progress.setEdge(CONTACT_START_AT_CONTENT_BOTTOM * viewport.svh + start - y);
      if (last === c) return;
      views.c = last = c;
      progress.paint(c);
      const next = c >= .55 ? 1 : 0;
      if (zone !== next) {
        setCurrent(next ? "contact" : "about");
        if (views.view === "about" && !menu.current?.open) setTheme(next ? "#5d74cb" : "#f7f7f7");
        zone = next;
      }
    }
    function native() { paint(wrapper.scrollTop); }
    function measure() {
      fitName(heading);
      // Start the sticky stage relative to the bottom of the final interest.
      runway.style.marginTop = -CONTACT_START_AT_CONTENT_BOTTOM * viewport.svh + "px";
      runway.style.height = (1 + ABOUT_CONTACT_SCROLL_LENGTH) * viewport.svh + "px";
      measureRunway();
    }
    function measureRunway() {
      const rect = frame.getBoundingClientRect();
      frameTop = rect.top - wrapper.getBoundingClientRect().top + wrapper.scrollTop;
      frameHeight = rect.height;
      start = runway.offsetTop;
      // Account for rounding to whole scroll pixels so the last frame is exactly 1.
      distance = Math.max(1, wrapper.scrollHeight - wrapper.clientHeight - start);
      scroll.current?.resize();
      last = -1;
      native();
    }
    function tick(time: number, ms: number) {
      if (!active.current) return;
      scroll.current?.raf(time * 1000);
      progress.tick(ms);
    }
    function disconnect() {
      observer?.disconnect();
      writing?.kill();
      if (autograph) gsap.set(strokes, { clearProps: "strokeDasharray,strokeDashoffset,visibility" });
      scroll.current?.destroy();
      scroll.current = null;
      wrapper.removeEventListener("scroll", native);
      gsap.ticker.remove(tick);
      gsap.killTweensOf(rows);
      rows.forEach(row => row.style.transform = "");
    }
    function configure() {
      disconnect();
      measure();
      if (reduce.matches) {
        wrapper.addEventListener("scroll", native, { passive: true });
        return;
      }
      const engine = scroll.current = new Lenis({
        wrapper, content, lerp: .08, autoResize: false,
        syncTouch: viewport.isTouch, syncTouchLerp: .08,
      });
      if (!active.current || menu.current?.open) engine.stop();
      engine.on("scroll", instance => paint(instance.scroll));
      gsap.ticker.add(tick);
      gsap.set(rows, { y: 40 });
      // Only animate the pen paths. The ink outlines stay fixed.
      if (autograph) gsap.set(strokes, { visibility: "hidden", strokeDasharray: "1 2", strokeDashoffset: 1 });
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer?.unobserve(entry.target);
          if (entry.target === autograph) {
            writing = gsap.timeline({ delay: .12 });
            for (const stroke of strokes) {
              const { pause, duration, ease } = stroke.dataset;
              writing.set(stroke, { visibility: "visible" }, "+=" + (pause ?? 0)).to(stroke, {
                strokeDashoffset: 0, autoRound: false,
                duration: Number(duration), ease: ease ?? "sine.inOut",
              });
            }
            continue;
          }
          gsap.to(entry.target, { y: 0, duration: .7, ease: "power3.out", clearProps: "transform" });
        }
      }, { root: wrapper });
      rows.forEach(row => observer!.observe(row));
      if (autograph) observer.observe(autograph);
    }
    remeasure.current = measure;
    configure();
    // Recalculate the runway start whenever the About content changes height.
    const pageResize = new ResizeObserver(measureRunway);
    pageResize.observe(content.querySelector(".about-page")!);
    window.addEventListener(layoutEvent, measure);
    reduce.addEventListener("change", configure);
    desktop.addEventListener("change", closeMenu);
    void document.fonts.ready.then(() => {
      if (mounted) { measure(); progress.resize(); }
    });
    return () => {
      mounted = false;
      clearTimeout(dropTimer.current);
      pageResize.disconnect();
      window.removeEventListener(layoutEvent, measure);
      reduce.removeEventListener("change", configure);
      desktop.removeEventListener("change", closeMenu);
      disconnect();
    };
  }, [progress]);

  function scrollToEdge(end: boolean) {
    const wrapper = scroller.current!;
    const y = end ? wrapper.scrollHeight - wrapper.clientHeight : 0;
    if (!scroll.current) { wrapper.scrollTop = y; return; }
    const duration = Math.max(1.6, Math.min(2.6, Math.abs(y - wrapper.scrollTop) / viewport.svh * .5));
    scroll.current.scrollTo(y, { duration, easing: gsap.parseEase("expo.inOut") });
  }

  function navigate(to: Destination) {
    menu.current?.close();
    if (to === "home" || to === "work") {
      setCurrent(to);
      return close(to);
    }
    scroll.current?.start();
    scrollToEdge(to === "contact");
  }

  function links(mobile: boolean) {
    const order: Destination[] = mobile ? ["home", "work", "about", "contact"] : ["home", "about", "work", "contact"];
    return <nav aria-label="Main">
      {order.map((to, index) => (
        <button key={to} type="button" onClick={() => navigate(to)}
          aria-current={current === to ? "location" : undefined}>
          {mobile && current === to && <small aria-hidden="true">{destinations[to].note}</small>}
          {destinations[to].title}
          {!mobile && index < order.length - 1 && <span aria-hidden="true">,</span>}
        </button>
      ))}
    </nav>;
  }

  return <main id="about" ref={scroller} data-lenis-prevent
    onPointerOver={event => {
      const target = event.target as Element;
      hover.current = target.closest(".book-sticker") ? "Drag me"
        : target.closest("a,button,[data-rise]") ? "(^o^)" : "(o_o)";
      cursor();
    }}>
    <div className="about-content">
      <header className="about-nav" data-current={current}>
        {links(false)}
        <button type="button" aria-haspopup="dialog" aria-controls="about-menu" onClick={() => {
          scroll.current?.stop();
          menu.current!.showModal();
          setTheme("#0a8fd8");
        }}>Menu</button>
        <dialog id="about-menu" ref={menu} aria-label="Menu"
          onKeyDown={event => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.close();
          }}
          onClose={() => {
            if (!active.current || menu.current?.open) return;
            scroll.current?.start();
            setTheme(views.c >= .55 ? "#5d74cb" : "#f7f7f7");
          }}>
          <div className="about-shutter" />
          <div className="menu-head">
            <span>{name}</span>
            <button type="button" onClick={() => menu.current!.close()}>Close</button>
          </div>
          {links(true)}
        </dialog>
      </header>
      <div className="about-page">
        <section className="about-landing" aria-labelledby="about-name">
          <h1 id="about-name" aria-label={name} tabIndex={-1}>
            {name.split(" ").map(word => <span className="about-clip" key={word}>
              <span className="about-word">{word}</span>
            </span>)}
          </h1>
          <div className="about-summary">
            <h2>{greeting}</h2>
            <div className="about-statement">
              <div>{intro.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
              {portrait && <img alt={name} src={portrait} onLoad={() => remeasure.current()} />}
            </div>
          </div>
        </section>
        <section className="about-proficiency" aria-labelledby="about-proficiency">
          <h2 id="about-proficiency">{proficiency.label}</h2>
          <p className="about-statement">{proficiency.statement}</p>
          <div className="proficiency-content">
            <div className="proficiency-portrait" onContextMenu={event => event.preventDefault()}>
              <div className="portrait-crop">
                <img {...proficiency.image} loading="lazy" draggable={false} />
              </div>
              {SHOW_SIGNATURE && <span className="portrait-signature" aria-hidden="true" dangerouslySetInnerHTML={{ __html: signature }} />}
            </div>
            <div className="proficiency-groups">
              {proficiency.groups.map(({ title, items }) =>
                <section key={title} data-rise>
                  <h3>{title}</h3>
                  <ul role="list">
                    {items.map(item => <li key={item}>{item}</li>)}
                  </ul>
                </section>
              )}
            </div>
          </div>
        </section>
        <TechStack onDragChange={onStickerDrag} />
        <section className="about-list" aria-labelledby="about-interests">
          <h2 id="about-interests">{interests.label}</h2>
          <ul role="list" ref={interestList}>
            {interests.items.map(({ title, sticker, detail }) =>
              <li key={sticker} data-rise>
                <h3>{title}</h3>
                <button type="button" aria-label={`Move ${title} sticker`}
                  className={`book-sticker ${sticker}`}
                  onPointerLeave={event => { delete event.currentTarget.dataset.dropped; }}>
                  <img className="decal" src={`/interests/${sticker}.svg`} alt="" draggable={false} />
                </button>
                <p>{detail}</p>
              </li>
            )}
          </ul>
        </section>
      </div>
      <div className="about-runway">
        <div className="about-stage">
          <ContactSection axis="y" progress={progress} resumeUrl={site.about.resumeUrl}
            notify={text => { notice.current = text; cursor(); }} />
        </div>
      </div>
    </div>
  </main>;
}
