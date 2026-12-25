import { memo, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { viewport } from "../lib/viewport";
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

const collection = stack.items;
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

const IDLE_MS = 10_000;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 767px)");
type Point = { x: number; y: number };
type Drag = Point & { id: number; button: HTMLButtonElement; start: Point; tilt: number; touch: boolean };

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

export function TechStack({ onDragChange }: { onDragChange: (held: boolean) => void }) {
  const section = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(narrow.matches);

  useLayoutEffect(() => {
    const root = section.current!;
    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>(".book-sticker"));
    const landings = root.querySelectorAll(".sticker-landing");
    const moved = new Map<HTMLButtonElement, Point>();
    const homes = new Map<HTMLButtonElement, Point>();
    let width = 1, height = 1, size = 1, layer = 0;
    let drag: Drag | null = null;
    let pending: Point & { id: number; timer: number } | null = null;
    let idle = 0, lastInput = 0;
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

    function place(button: HTMLButtonElement, x: number, y: number) {
      const home = homes.get(button)!;
      const edge = size * .55;
      x = Math.max(edge / width, Math.min(1 - edge / width, x));
      y = Math.max(edge / height, Math.min(1 - edge / height, y));
      if (Math.hypot(home.x - x, home.y - y) < .0001) {
        button.style.transform = "";
        moved.delete(button);
        return;
      }
      button.style.transform = `translate(${(x - home.x) * width}px, ${(y - home.y) * height}px)`;
      moved.set(button, { x, y });
    }

    // Read geometry only at layout time. The frozen small viewport height in
    // viewport.ts keeps the section stable when a mobile toolbar comes and goes.
    function measure() {
      width = root.clientWidth;
      height = root.clientHeight;
      size = buttons[0].offsetWidth;
      if (!width || !height) return;
      const mobile = narrow.matches;
      setCompact(mobile);
      buttons.forEach((button, i) => {
        const [x, y, , mx, my] = poses[collection[i].icon];
        const home = mobile ? { x: mx, y: my } : { x, y };
        homes.set(button, home);
        button.style.left = home.x * 100 + "%";
        button.style.top = home.y * 100 + "%";
        const point = moved.get(button);
        if (point) place(button, point.x, point.y);
      });
    }
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(root);
    resize.observe(buttons[0]);

    function reset() {
      idle = 0;
      let order = 0;
      moved.forEach((_, button) => {
        const from = button.style.transform;
        if (reduced.matches) {
          button.style.transform = "";
          button.style.zIndex = "";
          return;
        }
        // Lift in place, glide home, then settle. Keep the dropped position
        // underneath the animation until it finishes or the user grabs it again.
        const flight = button.animate([
          { transform: from + " translateY(0px) scale(1)", easing: "ease-out" },
          { transform: from + " translateY(-12px) scale(1.07)", offset: .13, easing: "cubic-bezier(.38,0,.28,1)" },
          { transform: "translate(0px, 0px) translateY(-7px) scale(1.04)", offset: .84, easing: "ease-in" },
          { transform: "translateY(1px) scale(.985)", offset: .93, easing: "ease-out" },
          { transform: "none" },
        ], { duration: 1120, delay: order++ * 75, fill: "both" });
        flight.onfinish = () => {
          button.style.transform = "";
          button.style.zIndex = "";
          flight.cancel();
        };
      });
      moved.clear();
    }
    function checkIdle() {
      const remaining = IDLE_MS - (performance.now() - lastInput);
      if (remaining > 0) idle = window.setTimeout(checkIdle, remaining);
      else reset();
    }
    function restartClock() {
      if (drag || !moved.size) return;
      lastInput = performance.now();
      if (!idle) idle = window.setTimeout(checkIdle, IDLE_MS);
    }

    function raise(button: HTMLButtonElement) {
      // A returning sticker can be picked up again at its current position.
      const home = homes.get(button)!;
      const flights = button.getAnimations();
      if (flights.length) {
        const transform = getComputedStyle(button).transform;
        const matrix = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
        flights.forEach(flight => {
          flight.onfinish = null;
          flight.cancel();
        });
        place(button, home.x + matrix.m41 / width, home.y + matrix.m42 / height);
      }
      button.style.zIndex = String(++layer);
      return moved.get(button) ?? home;
    }

    function pick(button: HTMLButtonElement, id: number, x: number, y: number, touch: boolean) {
      window.clearTimeout(idle);
      idle = 0;
      drag = { id, button, x, y, touch, tilt: 0, start: raise(button) };
      delete button.dataset.dropped;
      button.dataset.held = "true";
      root.dataset.hint = "done";
      onDragChange(true);
    }
    function move(d: Drag, x: number, y: number) {
      const dx = x - d.x, dy = y - d.y;
      const tilt = Math.round(10 * dx / (.4 * size + Math.hypot(dx, dy)));
      if (tilt !== d.tilt && !reduced.matches) {
        d.button.style.setProperty("--tilt", tilt + "deg");
        d.tilt = tilt;
      }
      place(d.button, d.start.x + dx / width, d.start.y + dy / height);
    }
    function drop() {
      if (!drag) return;
      const { button, touch } = drag;
      drag = null;
      delete button.dataset.held;
      if (!touch) button.dataset.dropped = "true";
      button.style.removeProperty("--tilt");
      onDragChange(false);
      restartClock();
    }
    function cancelPress() {
      if (pending) window.clearTimeout(pending.timer);
      pending = null;
    }
    function target(e: Event) {
      return (e.target as Element).closest<HTMLButtonElement>(".book-sticker");
    }

    // Let ordinary swipes reach Lenis. Only a stationary press claims a touch.
    function touchStart(e: TouchEvent) {
      cancelPress();
      const button = target(e);
      if (!button || drag || e.touches.length !== 1) return;
      const { identifier: id, clientX: x, clientY: y } = e.touches[0];
      const timer = window.setTimeout(() => {
        pending = null;
        if (!drag) pick(button, id, x, y, true);
      }, 200);
      pending = { id, x, y, timer };
    }
    function touchMove(e: TouchEvent) {
      const finger = e.touches[0];
      if (pending && (e.touches.length !== 1 || finger.identifier !== pending.id ||
          Math.hypot(finger.clientX - pending.x, finger.clientY - pending.y) >= 8)) cancelPress();
      if (!drag?.touch) return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      if (finger.identifier === drag.id) move(drag, finger.clientX, finger.clientY);
    }
    function touchEnd(e: TouchEvent) {
      cancelPress();
      const held = drag;
      if (held?.touch && !Array.from(e.touches).some(t => t.identifier === held.id)) drop();
    }
    function down(e: PointerEvent) {
      const button = target(e);
      if (!button || drag || !e.isPrimary || e.pointerType === "touch" || e.button !== 0) return;
      button.setPointerCapture(e.pointerId);
      pick(button, e.pointerId, e.clientX, e.clientY, false);
    }
    function pointerMove(e: PointerEvent) {
      if (idle) lastInput = performance.now();
      if (drag && !drag.touch && drag.id === e.pointerId) move(drag, e.clientX, e.clientY);
    }
    function release(e: PointerEvent) {
      if (drag && !drag.touch && drag.id === e.pointerId) drop();
    }
    function keyDown(e: KeyboardEvent) {
      const button = target(e);
      if (!button || drag) return;
      const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
      const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
      if (!dx && !dy) return;
      e.preventDefault();
      const point = raise(button);
      place(button, point.x + dx * size * .1 / width, point.y + dy * size * .1 / height);
      restartClock();
    }
    function click(e: MouseEvent) {
      const button = target(e);
      if (button && e.detail === 0) { raise(button); restartClock(); }
    }

    const events = new AbortController();
    const { signal } = events;
    root.addEventListener("pointerdown", down, { signal });
    root.addEventListener("pointermove", pointerMove, { signal });
    root.addEventListener("pointerup", release, { signal });
    root.addEventListener("pointercancel", release, { signal });
    root.addEventListener("lostpointercapture", release, { signal });
    root.addEventListener("touchstart", touchStart, { passive: true, signal });
    root.addEventListener("touchmove", touchMove, { passive: false, signal });
    root.addEventListener("touchend", touchEnd, { signal });
    root.addEventListener("touchcancel", touchEnd, { signal });
    root.addEventListener("keydown", keyDown, { signal });
    root.addEventListener("click", click, { signal });
    root.addEventListener("focusin", e => { if (target(e)?.matches(":focus-visible")) revealNow(); }, { signal });
    window.addEventListener("blur", () => { cancelPress(); drop(); }, { signal });

    return () => {
      events.abort();
      cancelPress();
      observer.disconnect();
      resize.disconnect();
      reduced.removeEventListener("change", motionChange);
      entrance?.kill();
      window.clearTimeout(idle);
      buttons.forEach(button => button.getAnimations().forEach(animation => animation.cancel()));
      if (drag) onDragChange(false);
    };
  }, [onDragChange]);

  const [first, second] = stack.label.split(" ");
  return <section className="tech-stack" aria-labelledby="about-stack" ref={section}>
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
  </section>;
}

