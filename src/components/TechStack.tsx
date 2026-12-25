import { memo, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { layoutEvent, viewport } from "../lib/viewport";
import { bindStickerDrag, narrow, reduced } from "../lib/stickerDrag";
import {
  siC, siDart, siPython, siJavascript, siTypescript, siGo,
  siFlutter, siReact, siFastapi, siExpress,
  siPostgresql, siMongodb, siSqlite, siGithubactions, siDocker,
} from "simple-icons";
import { site } from "../data/site";
import "../styles/stack.css";

const { stack } = site.about;
const icons = new Map([
  siC, siDart, siPython, siJavascript, siTypescript, siGo,
  siFlutter, siReact, siFastapi, siExpress,
  siPostgresql, siMongodb, siSqlite, siGithubactions, siDocker,
  {
    slug: "redis", hex: "D82720",
    path: "M.5 6 12 1 23.5 6V8L20 9.5 23.5 11V13L20 14.5 23.5 16V18L12 23 .5 18V16L4 14.5 .5 13V11L4 9.5 .5 8Z",
  },
  // Local symbols. Simple Icons has no Java mark and its "hive" is Hive Home.
  {
    slug: "java", hex: "D34A22",
    path: "M10 9C4 5 14 4 11 0c6 4-5 5-1 9Zm3 0c-4-3 3-4 3-6 2 3-5 3-3 6ZM3 10h16a4 4 0 0 1 0 8h-2a8 8 0 0 1-14-5Zm15 2v1q0 1.6-.4 3H19a2 2 0 0 0 0-4ZM1 21h20l-2 2H3Z",
  },
  {
    slug: "hive", hex: "D58408",
    path: "M12 0l5 3v6l-5 3-5-3V3ZM6 11l5 3v6l-5 3-5-3v-6Zm12 0 5 3v6l-5 3-5-3v-6Z",
  },
].map(icon => [icon.slug, icon]));

const collection = stack.groups.flatMap(group => group.items);
for (const { icon } of collection) {
  if (import.meta.env.DEV && !icons.has(icon)) console.warn("Missing technology icon", icon);
}
type Technology = typeof collection[number];

function RedisMark() {
  return <g transform="translate(24 10) scale(3)">
    {[10, 5, 0].map(y => <g key={y} transform={`translate(0 ${y})`}>
      <path fill="#a51a10" d="M.5 6 12 11 23.5 6V8L12 13 .5 8Z" />
      <path fill="#d92117" d="M.5 6 12 11V13L.5 8Z" />
      <path fill="#fa3022" d="M.5 6 12 1 23.5 6 12 11Z" />
    </g>)}
    <path fill="white" d="m11 2 .6 1 2.6.2-1.9.7.6 1-2-.6-2.3.6.9-1-1.8-.7 2.6-.2Z M9 8.3l4-1.6 1.9 1-3.7 1.7Z" />
    <ellipse cx="6.8" cy="6.1" rx="2.6" ry="1.06" fill="white" />
    <path fill="#621913" d="m14 5.6 3.4-1.5 3.2 1.5-3.2 1.5Z" />
  </g>;
}

const Decal = memo(function Decal({ name, icon, compact }: Technology & { compact: boolean }) {
  const mark = icons.get(icon);
  const id = useId();
  const split = compact && icon === "githubactions";
  const labelSize = split ? 16 : Math.min(17, 175 / name.length);
  const logoTransform = split ? "translate(30 5) scale(2.5)"
    : icon === "go" ? "translate(19 17) scale(3.4)" : "translate(24 10) scale(3)";
  const logo = "#" + id + "-logo";
  // The die cut follows both the mark and its lettering, including the folded reverse.
  return <svg className="decal" aria-hidden="true" viewBox="0 0 120 120"
    strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <linearGradient id={id + "-paper"} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#b0aaa0" />
        <stop offset=".4" stopColor="#fffefa" />
        <stop offset="1" stopColor="#e2ddd4" />
      </linearGradient>
      {mark && <path id={id + "-logo"} d={mark.path} transform={logoTransform} />}
      {icon === "python" && <clipPath id={id + "-upper"}>
        <path transform={logoTransform} d="M0 0H18.1V9Q18 12 15 12H9Q5.8 12 5.8 15V18H0Z" />
      </clipPath>}
      <text id={id + "-name"} x="60" y={!mark ? 66 : icon === "go" ? 94 : 103}
        textAnchor="middle" fontSize={labelSize} letterSpacing="-.045em">
        {split ? <><tspan x="60" y="86">GitHub</tspan><tspan x="60" y="103">Actions</tspan></> : name}
      </text>
      <g id={id}>
        {mark && <use href={logo} strokeWidth={split ? 5.2 : icon === "go" ? 3.85 : 4.35} />}
        <use href={"#" + id + "-name"} strokeWidth="13" />
      </g>
      <clipPath id={id + "-cut"}>
        <path className="sticker-crease" d="M-200 200 200 -200 200 200Z" />
      </clipPath>
    </defs>
    <g clipPath={"url(#" + id + "-cut)"}>
      <use href={"#" + id} fill="#222" stroke="#222" opacity=".11" y="3" />
      <use href={"#" + id} fill="#222" stroke="#222" opacity=".06" y="1.5" />
      <use href={"#" + id} fill="white" stroke="white" />
      {icon === "javascript" && <rect x="46" y="39" width="48" height="40" fill="#27241b" />}
      {icon === "redis" ? <RedisMark /> : icon === "python" ? <>
        <use href={logo} fill="#ffda48" />
        <use href={logo} fill="#3676a7" clipPath={"url(#" + id + "-upper)"} />
      </> : icon === "flutter" ? <>
        <use href={logo} fill="#54c5f8" />
        <g transform={logoTransform}>
          <path fill="#01579b" d="M7.86 17.53h7.38L21.7 24h-7.37Z" />
          <path fill="#29b6f6" d="m7.86 17.53 3.69-3.68 3.69 3.68-3.69 3.69Z" />
        </g>
      </> : mark && <use href={logo} fill={"#" + mark.hex} />}
      <use href={"#" + id + "-name"} fill="#161616" stroke="#161616" strokeWidth=".55" />
    </g>
    <g clipPath={"url(#" + id + "-cut)"}>
      <g className="decal-back">
        <use href={"#" + id} fill="#302718" stroke="#302718" opacity=".22" x="-2" y="-2" />
        <use href={"#" + id} fill={"url(#" + id + "-paper)"} stroke="#e1ded6" />
      </g>
    </g>
  </svg>;
});

// Centers in section coordinates. The two compositions share a resting angle.
//                          desktop x/y, degrees, portrait x/y
const poses: Record<string, [number, number, number, number, number]> = {
  java:          [.089, .192, -10, .18, .084],
  c:             [.249, .176,   8, .52, .123],
  dart:          [.367, .324,  -8, .83, .068],
  python:        [.484, .161,  11, .15, .235],
  javascript:    [.714, .409,  -9, .46, .259],
  typescript:    [.795, .187,   7, .80, .207],
  go:            [.603, .261,  -6, .20, .403],
  flutter:       [.074, .632, -11, .54, .378],
  react:         [.194, .415,   8, .84, .438],
  fastapi:       [.422, .648,  10, .16, .570],
  express:       [.918, .336,  -8, .48, .622],
  postgresql:    [.662, .802,   9, .79, .548],
  mongodb:       [.547, .616, -10, .21, .756],
  redis:         [.286, .746,  -8, .53, .733],
  sqlite:        [.929, .782,  10, .85, .703],
  hive:          [.149, .842,   8, .15, .881],
  githubactions: [.474, .855,  -5, .46, .939],
  docker:        [.819, .641,  -9, .80, .895],
};

type StackProps = { onDragChange: (held: boolean) => void };

// Both layouts share a grid cell during the switch. Measure once, including
// any stickers the visitor moved, then run the same motion in either direction.
function stackMotion(root: HTMLElement, fromText: boolean) {
  const board = root.querySelector<HTMLElement>(".tech-stack")!;
  const text = root.querySelector<HTMLElement>(".stack-text")!;
  const title = board.querySelector("h2")!;
  const heading = text.querySelector("h2")!;
  const names = text.querySelectorAll("li");
  const flights = Array.from(board.querySelectorAll(".sticker-landing"), (sticker, i) => {
    const a = sticker.getBoundingClientRect();
    const b = names[i].getBoundingClientRect();
    return {
      sticker, name: names[i],
      x: b.left - a.left + (b.width - a.width) / 2,
      y: b.top - a.top + (b.height - a.height) / 2,
    };
  });
  const a = title.getBoundingClientRect();
  const b = heading.getBoundingClientRect();
  const scale = parseFloat(getComputedStyle(heading).fontSize) / parseFloat(getComputedStyle(title).fontSize);
  const bottom = root.getBoundingClientRect().bottom;
  const boardOffset = board.getBoundingClientRect().bottom - bottom;
  const textOffset = text.getBoundingClientRect().bottom - bottom;
  // A shared duration keeps even the staggered tracks in sync on reversal.
  // Native transform/opacity keyframes need no per-frame JS or style writes.
  const duration = Math.max(770, 600 + (flights.length - 1) * 10);
  const easing = "cubic-bezier(.65, 0, .35, 1)";
  const animations: Animation[] = [];
  function animate(element: Element, frames: Keyframe[]) {
    const animation = new Animation(new KeyframeEffect(element, frames, { duration, fill: "both" }));
    if (fromText) animation.playbackRate = -1;
    animation.play();
    animations.push(animation);
  }
  function tween(element: Element, start: number, length: number, from: Keyframe, to: Keyframe) {
    animate(element, [
      from, { ...from, offset: start / duration, easing },
      { ...to, offset: (start + length) / duration }, to,
    ]);
  }
  function shrink(element: Element, transform: string, start: number, fade: number, end: number) {
    animate(element, [
      { transform: "none", opacity: 1 },
      { transform: "none", offset: start / duration, easing },
      { opacity: 1, offset: (start + fade) / duration, easing },
      { opacity: 0, offset: (start + end) / duration },
      { transform, offset: (start + 560) / duration },
      { transform, opacity: 0 },
    ]);
  }
  const y = b.top - a.top + (b.height - a.height) / 2;
  shrink(title, `translateY(${y}px) scale(${scale})`, 0, 140, 420);
  const visible = { opacity: 1, transform: "none" };
  tween(heading, 320, 280, { opacity: 0, transform: "translateY(10px)" }, visible);
  text.querySelectorAll("section").forEach((row, i) =>
    tween(row, 240 + i * 45, 270, { opacity: 0 }, { opacity: 1 }));
  tween(board.querySelector(".stack-dots")!, 550, 220, { opacity: 1 }, { opacity: 0 });
  flights.forEach(({ sticker, name, x, y }, i) => {
    const start = i * 10;
    shrink(sticker, `translate(${x}px, ${y}px) scale(.18)`, start, 350, 550);
    tween(name, start + 390, 210, { opacity: 0, transform: "translateY(6px)" }, visible);
  });
  // Absorb the difference in section heights without resizing the scroller every frame.
  if (root.nextElementSibling) {
    tween(root.nextElementSibling, 40, 700,
      { transform: `translateY(${boardOffset}px)` }, { transform: `translateY(${textOffset}px)` });
  }
  return animations;
}

export function TechStack({ onDragChange }: StackProps) {
  const root = useRef<HTMLElement>(null);
  const motion = useRef<Animation[]>([]);
  const [textOnly, setTextOnly] = useState(false);
  const [fromText, setFromText] = useState<boolean | null>(null);
  const switching = fromText !== null;
  const target = textOnly ? "Stickers" : "Text";

  useLayoutEffect(() => {
    if (fromText === null) return;
    const finish = () => setFromText(null);
    const tracks = motion.current = stackMotion(root.current!, fromText);
    tracks[0].onfinish = finish;
    window.addEventListener(layoutEvent, finish);
    reduced.addEventListener("change", finish);
    return () => {
      window.removeEventListener(layoutEvent, finish);
      reduced.removeEventListener("change", finish);
      tracks[0].onfinish = null;
      tracks.forEach(track => track.cancel());
      motion.current = [];
    };
  }, [fromText]);

  function toggle() {
    if (switching) motion.current.forEach(track => track.updatePlaybackRate(textOnly ? -1 : 1));
    else if (!reduced.matches) setFromText(textOnly);
    setTextOnly(value => !value);
  }

  return <section ref={root} className="stack-section" aria-labelledby={textOnly ? "stack-text-title" : "about-stack"}>
    <button type="button" className="stack-toggle" aria-label={`Show ${target.toLowerCase()} view of tech stack`}
      onClick={toggle}>
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 18 18" fill="none"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {textOnly
          ? <path d="M16 10V7a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v4a5 5 0 0 0 5 5h3l6-6Zm0 0h-3a3 3 0 0 0-3 3v3" />
          : <path d="M2 4h14M2 9h10M2 14h14" />}
      </svg>
      {target}
    </button>
    {(textOnly || switching) && <div className="stack-text" inert={!textOnly}>
      <h2 id="stack-text-title">{stack.label}</h2>
      {stack.groups.map(({ title, items }) =>
        <section key={title}>
          <h3>{title}</h3>
          <ul role="list">
            {items.map(({ name }) => <li key={name}>{name}</li>)}
          </ul>
        </section>
      )}
    </div>}
    <StickerBoard hidden={textOnly && !switching} switching={switching} onDragChange={onDragChange} />
  </section>;
}

function StickerBoard({ hidden, switching, onDragChange }: StackProps & { hidden: boolean; switching: boolean }) {
  const section = useRef<HTMLDivElement>(null);
  const prepare = useRef<() => void>(null);
  const [compact, setCompact] = useState(narrow.matches);

  useLayoutEffect(() => {
    const root = section.current!;
    const landings = root.querySelectorAll(".sticker-landing");
    let entrance: gsap.core.Tween | undefined;

    function finishEntrance() {
      root.dataset.landed = "true";
      if (viewport.isTouch && !reduced.matches && !root.dataset.hint) root.dataset.hint = "peel";
    }

    // About unmounts when closed. Disconnecting here prevents replays on scroll or resize.
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.intersectionRatio >= .4)) return;
      observer.disconnect();
      if (root.dataset.landed || entrance) return;
      entrance = gsap.fromTo(landings, {
        y: -16, scale: 1.15, rotation: i => i % 2 ? 8 : -8, opacity: 0,
      }, {
        y: 0, scale: 1, rotation: 0, opacity: 1, duration: .38, stagger: .055,
        ease: "power3.out", onComplete() {
          finishEntrance();
          gsap.set(landings, { clearProps: "transform,opacity" });
        },
      });
    }, { root: root.closest("#about"), threshold: .4 });

    function revealNow() {
      if (root.dataset.landed) return;
      observer.disconnect();
      entrance?.kill();
      finishEntrance();
      gsap.set(landings, { clearProps: "transform,opacity" });
    }
    function motionChange() { if (reduced.matches) revealNow(); }
    if (reduced.matches) revealNow();
    else observer.observe(root);
    reduced.addEventListener("change", motionChange);

    const stickers = bindStickerDrag(root, onDragChange, mobile => {
      setCompact(mobile);
      return collection.map(({ icon }) => {
        const [x, y, , mx, my] = poses[icon];
        return mobile ? { x: mx, y: my } : { x, y };
      });
    });
    prepare.current = () => {
      stickers?.cancelDrag();
      // Hiding and showing the board would restart the first sticker's peel hint.
      if (viewport.isTouch) root.dataset.hint = "done";
      revealNow();
      stickers?.measure();
    };
    function focusSticker(e: FocusEvent) {
      if ((e.target as Element).matches(".book-sticker:focus-visible")) revealNow();
    }
    root.addEventListener("focusin", focusSticker);

    return () => {
      prepare.current = null;
      root.removeEventListener("focusin", focusSticker);
      stickers?.dispose();
      observer.disconnect();
      reduced.removeEventListener("change", motionChange);
      entrance?.kill();
    };
  }, [onDragChange]);

  useLayoutEffect(() => {
    if (switching) prepare.current?.();
  }, [switching]);

  const [first, second] = stack.label.split(" ");
  return <div className="tech-stack" hidden={hidden} inert={switching} ref={section}>
    <div className="stack-dots" aria-hidden="true" />
    <h2 id="about-stack"><span>{first}</span>{" "}<span>{second}</span></h2>
    <ul className="stack-stickers" role="list">
      {collection.map(item => <li key={item.icon}>
        <button type="button" className="book-sticker" aria-label={item.name}
          style={{ "--angle": poses[item.icon][2] + "deg" } as CSSProperties}
          onPointerLeave={e => { delete e.currentTarget.dataset.dropped; }}>
          <span className="sticker-landing"><Decal {...item} compact={compact} /></span>
        </button>
      </li>)}
    </ul>
  </div>;
}

