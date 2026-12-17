import { contactMotion, contactRun } from "../lib/contactMotion";
import { layoutEvent, viewport, restorePosition } from "../lib/viewport";
import { NORMALIZE_SCROLL_ON_TOUCH } from "../data/site";
import { startup, warmupState } from "../lib/warmup";
import { WORK_START_AT_PEEL, workMotion } from "../lib/workMotion";
import { skyState } from "../lib/skyState";
import { useLayoutEffect, useRef } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
if (viewport.isTouch) {
  ScrollTrigger.config({ ignoreMobileResize: true, autoRefreshEvents: "visibilitychange,DOMContentLoaded,load" });
  if (NORMALIZE_SCROLL_ON_TOUCH)
    ScrollTrigger.normalizeScroll({ allowNestedScroll: true, type: "touch,wheel,pointer" });
}
export const weights = {
  hero: 0.12,
  intro: 1,
  introSettle: 0.32,
  paperReveal: 1.15,
  titleBloom: 0.9,
  peel: 0.68,
  peelFinish: 0.42,
};
export const panels = ["home", "about", "selected", "work", "contact"];
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export function useLenis(onProgress: (value: number) => void) {
  const workCards = useRef<ReturnType<typeof workMotion> | null>(null);
  const engine = useRef<Lenis | null>(null);
  const destinations = useRef<((index: number) => number) | null>(null);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(
      {
        desktop: viewport.isTouch ? "not all" : "(min-width:768px)",
        reduce: "(prefers-reduced-motion:reduce)",
        // GSAP skips initializing the reserved "all" key, which would
        // tear down the touch scroller on its first orientation change.
        [viewport.isTouch ? "always" : "all"]: "all",
      },
      (ctx) => {
        const { desktop, reduce } = ctx.conditions!;
        const track = document.querySelector<HTMLElement>(".track")!;
        const sections = panels.map((id) => document.getElementById(id)!);
        const [, intro, , work, contact] = sections;
        const wipe = contactMotion(contact, !desktop, !!reduce);
        sections[4] = document.getElementById("contact-space")!;
        const title = document.querySelector<HTMLElement>(".title-panel")!;
        const paper = document.querySelector<HTMLElement>(".paper-reveal")!;
        const sky = document.querySelector<HTMLElement>(".sky")!;
        const approach = { x: 0, paper: 0, bloom: 0, peel: 0, pan: 0, contact: 0 };
        const cards = workMotion(work, !!desktop, !!reduce);

        workCards.current = cards;
        let run: ReturnType<typeof contactRun>;
        let travel = 0;
        const trackX = () => desktop ? approach.x + approach.pan * travel : approach.x;
        const moveTrack = gsap.quickSetter(track, "x", "px");
        const lenis = new Lenis({
          autoResize: !viewport.isTouch,
          smoothWheel: !!desktop && !reduce,
          anchors: false,
        });
        engine.current = lenis;
        // Only constrain forward travel into work. Keep the short hold available
        // on the way back so the vines can retract while the title is centered.
        let entry = Infinity, edge = Infinity, firstCard = Infinity;
        let previousY = scrollY, blockedAt = -Infinity, waitingSince = 0;
        let swipeTimer = 0, swipePending = false;
        function finishSwipe() {
          swipePending = false;
          if (!lenis.isStopped && scrollY >= entry && scrollY < firstCard)
            lenis.scrollTo(firstCard, { duration: .65, userData: { navigation: true } });
        }
        function scheduleSwipe() {
          clearTimeout(swipeTimer);
          swipeTimer = window.setTimeout(finishSwipe, 90);
        }
        lenis.on("virtual-scroll", ({ event }) => {
          if (!swipePending) return;
          if (event.type === "touchstart") clearTimeout(swipeTimer);
          if (event.type === "touchend") scheduleSwipe();
        });
        function handoff() {
          const y = scrollY;
          const from = previousY;
          previousY = y;
          if (y === from) return;
          if (swipePending) {
            // Native touch motion cancels a tween started mid-swipe. Wait for
            // the last scroll event and finish only the remaining distance.
            clearTimeout(swipeTimer);
            if (y > from && y < firstCard && !lenis.userData.navigation) {
              if (!lenis.isTouching) scheduleSwipe();
              return;
            }
            swipePending = false;
          }
          if (y < from) {
            blockedAt = -Infinity;
            waitingSince = 0;
            return;
          }
          if (reduce || !warmupState.revealed || lenis.isStopped || lenis.userData.navigation ||
              from > edge || y < entry) return;

          const now = performance.now();
          if (!waitingSince) waitingSince = now;
          // A missing renderer must never strand the page. Discard momentum
          // from the incoming gesture rather than queuing it behind the bloom.
          const growing = title.dataset.gardenReady !== "true";
          if ((growing || now - blockedAt < 90) && now - waitingSince < 6000) {
            blockedAt = now;
            previousY = edge;
            if (y !== edge || lenis.targetScroll !== edge)
              lenis.scrollTo(edge, { immediate: true });
            return;
          }

          // One forward gesture carries the peel through to the first card.
          // Let larger scrolls continue and leave reverse input interruptible.
          if (desktop) {
            if (lenis.targetScroll < firstCard)
              lenis.scrollTo(firstCard, { programmatic: false, lerp: .095 });
          } else if (y < firstCard) {
            swipePending = true;
            if (!lenis.isTouching) scheduleSwipe();
          }
        }
        lenis.on("scroll", handoff);
        const tick = (time: number, elapsedMs: number) => {
          lenis.raf(time * 1000);
          if (desktop || scrollY <= run.stop) cards.tick(time, elapsedMs, trackX(), approach.peel);
          wipe.tick(elapsedMs);
        };
        gsap.ticker.add(tick);
        lenis.on("scroll", ScrollTrigger.update);
        let width = viewport.w,
          lastPaper = -1,
          lastPeel = -1,
          lastContact = -1,
          lastVisit = -1;
        const theme = viewport.isTouch ? document.createElement("meta") : null;
        if (theme) {
          theme.name = "theme-color";
          document.head.append(theme);
        }
        let lastBloom = 0, reversing = false;
        title.dataset.reversing = "false";
        function paint() {
          const x = trackX();
          const {
            paper: reveal,
            peel: exit,
            contact: ending,
          } = approach;
          if (theme) {
            const color = ending >= .9 ? "#5d74cb" : reveal >= .5 ? "#f7f7f7" : "#4a9fd8";
            if (theme.content !== color) theme.content = color;
          }
          skyState.progress = Math.min(1, x) + 0.18 * reveal;
          skyState.velocity = lenis.velocity;
          sky.style.setProperty("--sky-haze", String(0.11 * skyState.progress));
          if (desktop) {
            moveTrack(-x * width);
          } else {
            // Native vertical scroll continues through the sky while the
            // already hidden track stays parked just beyond the top edge.
            track.style.transform = scrollY > run.stop
              ? `translate3d(0,${scrollY - run.stop}px,0)` : "";
          }
          // The heading itself doesn't move during the hold. Track travel through
          // it so a reversal reaches the garden before the letters slide away.
          const bloom = approach.bloom;
          const wasReversing = reversing;
          if (reveal < 1 || exit > 0) {
            reversing = false;
            lastBloom = bloom;
          } else if (Math.abs(bloom - lastBloom) >= .01) {
            reversing = bloom < lastBloom;
            lastBloom = bloom;
          }
          if (reversing !== wasReversing) title.dataset.reversing = String(reversing);
          if (reveal !== lastPaper || exit !== lastPeel) {
            title.dataset.arrival = String(reveal);
            title.dataset.exit = String(exit);
            lastPeel = exit;
            title.dispatchEvent(new Event("titleframe"));
          } else if (reversing !== wasReversing) {
            title.dispatchEvent(new Event("gardensync"));
          }
          if (reveal !== lastPaper) {
            paper.style.setProperty("--paper-progress", String(reveal));

            // Finish the sky fade before the outer feather crosses the left edge.
            const outerEdge = viewport.w * (1 - .5 * reveal)
              - Math.max(viewport.w, viewport.h) * (.585 * reveal + 1.95 * reveal ** 2);
            const opacity = clamp(Math.min(1 - reveal, outerEdge / viewport.w) * 1.05 - .05);
            sky.style.opacity = String(opacity);
            const covered = String(opacity === 0);
            if (document.body.dataset.covered !== covered) {
              document.body.dataset.covered = covered;
              window.dispatchEvent(new Event("skycoverage"));
            }
            lastPaper = reveal;
          }
          const distance = desktop ? (x - 2) * width : Math.min(scrollY, run.stop);
          wipe.setEdge(run.edgeAt(distance));
          if (ending !== lastContact) {
            wipe.paint(ending);
            lastContact = ending;
          }
          const visit = Math.min(x, 2) + ending;
          if (visit !== lastVisit) {
            onProgress(visit);
            lastVisit = visit;
          }
          if (x > 0.25) intro.classList.add("entered");
        }
        let cleanup = () => {};
        if (desktop) {
          const peelBreak = .45;
          const arrivalDelay = weights.peel * WORK_START_AT_PEEL / peelBreak;
          const secondsPerWidth = weights.peel + weights.peelFinish - arrivalDelay;
          // Keep the original scale for moving segments. Only shorten the hold.
          const hold = reduce ? weights.titleBloom : .34;
          const beforePan = weights.hero + weights.intro + weights.introSettle +
            weights.paperReveal + hold + arrivalDelay;
          // Keep the existing work speed. Only the contact segment has a
          // fixed physical scroll length, independent of project count.
          function measureRun() {
            const previous = beforePan - hold + weights.titleBloom + secondsPerWidth * Math.max(1, cards.trackWidth / width) + 1;
            const pxPerUnit = (track.scrollWidth - innerWidth) / previous;
            run = contactRun(work, false, secondsPerWidth * pxPerUnit);
            travel = run.stop / width;
            const start = beforePan + secondsPerWidth * run.start / width;
            return { start, duration: run.length / pxPerUnit, end: start * pxPerUnit + run.length };
          }
          let timings = measureRun();
          const master = gsap.timeline({
            defaults: { ease: "none" },
            onUpdate: paint,
            scrollTrigger: {
              trigger: ".world",
              pin: true,
              scrub: reduce ? true : 1,
              start: "top top",
              end: () => "+=" + timings.end,
              onRefresh: paint,
            },
          });
          function segment(
            name: keyof typeof weights,
            values: gsap.TweenVars,
            duration = weights[name],
          ) {
            master
              .addLabel(name)
              .to(
                approach,
                { ...values, duration },
                name,
              );
          }
          segment("hero", { x: 0 });
          segment("intro", { x: 0.85 });
          segment("introSettle", { x: 1 });
          segment("paperReveal", { x: 2, paper: 1 });
          segment("titleBloom", { x: 2, bloom: 1 }, hold);
          segment("peel", { peel: peelBreak });
          segment("peelFinish", { peel: 1 });
          master.addLabel("workPan");
          // Hold the pan once all card and caption edges have cleared the screen.
          const panStart = master.labels.peel + arrivalDelay;
          master.to(approach, { pan: 1, duration: secondsPerWidth * travel }, panStart);
          const pan = master.recent() as gsap.core.Tween;
          master.addLabel("contactReveal", timings.start);
          master.to(approach, {
            contact: 1, duration: timings.duration,
          }, "contactReveal");
          const handoff = master.recent() as gsap.core.Tween;
          const at35 = weights.peel * (.35 - WORK_START_AT_PEEL) / peelBreak;
          if (import.meta.env.DEV) cards.check(at35 / secondsPerWidth);

          // Change the lengths in place. The normalized pan lets the same
          // ticker drive both the track and hit areas across a lane change.
          let resizeTimer = 0;
          function repack() {
            const trigger = master.scrollTrigger!;
            const progress = trigger.progress;
            width = innerWidth;
            cards.layout();
            timings = measureRun();
            pan.duration(secondsPerWidth * travel);
            master.addLabel("contactReveal", timings.start);
            handoff.duration(timings.duration).startTime(timings.start);
            ScrollTrigger.refresh();
            lenis.resize();
            lenis.scrollTo(trigger.start + progress * (trigger.end - trigger.start),
              { immediate: true, force: true });
            master.progress(progress);
            paint();
            if (import.meta.env.DEV) cards.check(at35 / secondsPerWidth);
          }
          function resize() {
            clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(repack, 150);
          }
          window.addEventListener("resize", resize);
          const stops = ["hero", "paperReveal", "titleBloom", "workPan"];
          destinations.current = (index) => {
            const trigger = master.scrollTrigger!;
            const fraction =
              index === 4
                ? 1
                : (master.labels[stops[index]] +
                    (index === 2 || index === 3 ? 0.004 : 0)) /
                  master.duration();
            return trigger.start + (trigger.end - trigger.start) * fraction;
          };
          function measureHandoff() {
            const trigger = master.scrollTrigger!;
            const unit = (trigger.end - trigger.start) / master.duration();
            entry = Math.ceil(trigger.start + master.labels.titleBloom * unit);
            edge = Math.floor(trigger.start + master.labels.peel * unit) - 1;
            firstCard = Math.ceil(trigger.start + master.labels.workPan * unit);
            previousY = scrollY;
          }
          ScrollTrigger.addEventListener("refresh", measureHandoff);
          measureHandoff();
          const prime = () => {
            // Finish a pending hash jump behind the loader instead of scrubbing into it.
            if (!reduce) master.scrollTrigger?.getTween()?.progress(1);
            const current = master.progress();
            lenis.stop();
            for (const progress of [0.5, 1, current])
              master.progress(progress, true);
            paint();
            lenis.start();
          };
          startup.addEventListener("prime", prime);
          cleanup = () => {
            ScrollTrigger.removeEventListener("refresh", measureHandoff);
            startup.removeEventListener("prime", prime);
            window.removeEventListener("resize", resize);
            clearTimeout(resizeTimer);
          };
          if (warmupState.siteReady) ScrollTrigger.refresh();
        } else {
          // Leave the last viewport of the native spacer for the original peel.
          const titleScreens = reduce ? 1 : 1.32;
          sections[2].style.height = `calc(var(--small-height) * ${titleScreens})`;
          let bounds = sections.map((el) => ({
            top: el.offsetTop,
            height: el.offsetHeight,
          }));
          let endY = 0;
          const readBounds = () => {
            track.style.transform = "";
            cards.layout();
            bounds = sections.map((el) => ({
              top: el.offsetTop,
              height: el.offsetHeight,
            }));
            run = contactRun(work, true, viewport.h);
            entry = bounds[2].top;
            edge = entry + Math.floor(bounds[2].height * (1 - 1 / titleScreens));
            firstCard = bounds[3].top;
            endY = Math.round(run.start + run.length);
            const spacer = endY + viewport.h - bounds[4].top;
            sections[4].style.height = spacer + "px";
            bounds[4].height = spacer;
          };
          let lastY = scrollY;
          const update = () => {
            handoff();
            const y = scrollY;
            if (viewport.isTouch && innerWidth === viewport.w) lastY = y;
            let i = bounds.findLastIndex((el) => el.top <= y + 1);
            i = Math.max(0, i);
            const current = i + (y - bounds[i].top) / bounds[i].height;
            approach.x = Math.max(0, current);
            approach.paper = clamp(current - 1);
            approach.bloom = reduce ? 0 : clamp((current - 2) * titleScreens / (titleScreens - 1));
            approach.peel = clamp(1 + (current - 3) * titleScreens);
            approach.contact = y >= endY ? 1 : clamp((y - run.start) / run.length);
            paint();
          };
          readBounds();
          // GSAP also refreshes on orientation media changes. Count that refresh
          // once instead of repeating it after our debounced layout.
          let refreshedWidth = viewport.w;
          const refreshed = () => { refreshedWidth = innerWidth; };
          const reflow = () => {
            const saved = lastY, previousEnd = endY;
            readBounds();
            if (refreshedWidth === width || refreshedWidth !== viewport.w) ScrollTrigger.refresh();
            width = viewport.w;
            lenis.resize();
            lenis.scrollTo(restorePosition(saved, previousEnd, endY), { immediate: true, force: true });
            lastPaper = lastContact = -1;
            update();
          };
          let observer: ResizeObserver | undefined;
          if (viewport.isTouch) {
            lenis.resize();
            ScrollTrigger.addEventListener("refresh", refreshed);
            window.addEventListener(layoutEvent, reflow);
          } else {
            observer = new ResizeObserver(() => { readBounds(); update(); });
            sections.forEach(el => observer!.observe(el));
          }
          destinations.current = (i) => i === 4 ? endY : sections[i].offsetTop;
          window.addEventListener("scroll", update, { passive: true });
          update();
          cleanup = () => {
            observer?.disconnect();
            ScrollTrigger.removeEventListener("refresh", refreshed);
            window.removeEventListener(layoutEvent, reflow);
            sections[2].style.removeProperty("height");
            sections[4].style.removeProperty("height");
            window.removeEventListener("scroll", update);
          };
        }
        paint();
        return () => {
          clearTimeout(swipeTimer);
          cleanup();
          theme?.remove();
          wipe.dispose();
          cards.dispose();
          workCards.current = null;
          gsap.ticker.remove(tick);
          lenis.destroy();
          engine.current = null;
          destinations.current = null;
          track.style.transform = "";
        };
      },
    );
    return () => mm.revert();
  }, [onProgress]);
  function go(index: number, immediate = false) {
    const to = destinations.current?.(index);
    if (to !== undefined)
      engine.current?.scrollTo(to, {
        userData: { navigation: true },
        duration: index === 0 ? 1.6 + clamp(scrollY / Math.max(1, engine.current.limit)) : 1.05,
        easing: index === 0 ? gsap.parseEase("expo.inOut") : undefined,
        force: true,
        immediate:
          immediate || matchMedia("(prefers-reduced-motion:reduce)").matches,
      });
  }
  return { go, engine, workCards };
}
