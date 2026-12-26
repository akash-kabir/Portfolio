import { views, setTheme } from "../lib/views";
import type { useContactProgress } from "../components/ContactSection";
import { contactRun } from "../lib/contactMotion";
import { layoutEvent, viewport, restorePosition, toolbarInset } from "../lib/viewport";
import { NORMALIZE_SCROLL_ON_TOUCH } from "../data/site";
import { startup, warmupState } from "../lib/warmup";
import { MOBILE_WORK_INSET, WORK_START_AT_PEEL, workArrival, workMotion } from "../lib/workMotion";
import { skyState } from "../lib/skyState";
import type { Panel } from "../lib/routes";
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
// More is a stop inside the work section, not a separate scroll scene.
const panels = ["home", "intro", "selected", "work", "contact"] as const;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

// At the marked S/P pose the first card has crossed 32% of the viewport.
// Fit the rest of the heading exit to the card's linear travel.
function exitDistance(entry: number, perViewport: number) {
  return perViewport * .32 * (1 - entry) / (.723 - entry);
}

export function useLenis(onProgress: (value: number) => void, wipe: ReturnType<typeof useContactProgress>) {
  const settle = useRef(() => {});
  const workCards = useRef<ReturnType<typeof workMotion> | null>(null);
  const engine = useRef<Lenis | null>(null);
  const destinations = useRef<((panel: Panel) => number) | null>(null);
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
        const [, intro, , work] = sections;
        const more = work.querySelector<HTMLElement>(".work-more")!;
        sections[4] = document.getElementById("contact-space")!;
        const title = document.querySelector<HTMLElement>(".title-panel")!;
        const paper = document.querySelector<HTMLElement>(".paper-reveal")!;
        const sky = document.querySelector<HTMLElement>(".sky")!;
        const approach = { x: 0, paper: 0, bloom: 0, exit: 0, peel: 0, pan: 0, contact: 0 };
        // Start cards at ~35% heading fade. Staggered letters reach 65% mean
        // opacity at different points in portrait and landscape.
        const cardEntry = () => reduce ? .35 : viewport.h > viewport.w ? .3878 : .3624;
        const cards = workMotion(work, !!desktop, !!reduce);

        workCards.current = cards;
        let run: ReturnType<typeof contactRun>;
        let remainingWidths = 0;
        const trackX = () => desktop
          ? approach.x + workArrival(approach.peel) + approach.pan * remainingWidths
          : approach.x;
        const moveTrack = gsap.quickSetter(track, "x", "px");
        let entry = Infinity, edge = Infinity;
        const sceneY = () => viewport.isTouch ? Math.max(0, Math.round(scrollY - toolbarInset())) : scrollY;
        let previousY = sceneY(), blockedAt = -Infinity, waitingSince = 0;
        const lenis = new Lenis({
          autoResize: !viewport.isTouch,
          smoothWheel: !!desktop && !reduce,
          anchors: false,
          virtualScroll: () => warmupState.revealed,
        });
        engine.current = lenis;
        if (views.paused || views.phase !== "idle") lenis.stop();
        // Only the bloom can hold the scroll. After it finishes, each scroll
        // delta moves the letters or the cards by that amount in either direction.
        function handoff() {
          const y = sceneY();
          const from = previousY;
          previousY = y;
          if (y === from || reduce || !warmupState.revealed ||
              lenis.isStopped || lenis.userData.navigation) return;
          if (y < from) {
            blockedAt = -Infinity;
            waitingSince = 0;
            return;
          }
          if (from > edge || y < entry) return;

          const now = performance.now();
          if (!waitingSince) waitingSince = now;
          // A missing renderer must never strand the page. Discard momentum
          // from the incoming gesture rather than queuing it behind the bloom.
          const growing = title.dataset.gardenReady !== "true";
          if ((growing || now - blockedAt < 90) && now - waitingSince < 6000) {
            blockedAt = now;
            previousY = edge;
            const target = edge + toolbarInset();
            if (y !== edge || Math.abs(lenis.targetScroll - target) > .5)
              lenis.scrollTo(target, { immediate: true });
          }
        }
        lenis.on("scroll", handoff);
        const tick = (time: number, elapsedMs: number) => {
          if (views.paused) return;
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
        let lastBloom = 0, reversing = false, lastGrowthTarget = -1;
        function paint() {
          const x = trackX();
          const { paper: reveal, contact: ending, exit } = approach;
          if (viewport.isTouch) {
            const color = ending >= .9 ? "#5d74cb" : reveal >= .5 ? "#f7f7f7" : "#4a9fd8";
            views.homeColor = color;
            if (views.view === "home") setTheme(color);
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
          // Touch uses position through the hold. A small reverse delta from
          // browser chrome must never tell the whole garden to unwind.
          const bloom = approach.bloom;
          if (!viewport.isTouch) {
            if (reveal < 1 || exit > 0) {
              reversing = false;
              lastBloom = bloom;
            } else if (Math.abs(bloom - lastBloom) >= .01) {
              reversing = bloom < lastBloom;
              lastBloom = bloom;
            }
          }
          const growthTarget = viewport.isTouch && !reduce ? bloom : Number(!reversing);
          const growthChanged = growthTarget !== lastGrowthTarget;
          if (growthChanged) {
            title.dataset.growthTarget = String(growthTarget);
            lastGrowthTarget = growthTarget;
          }
          if (reveal !== lastPaper || exit !== lastPeel) {
            title.dataset.arrival = String(reveal);
            title.dataset.exit = String(exit);
            lastPeel = exit;
            title.dispatchEvent(new Event("titleframe"));
          } else if (growthChanged) {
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
          // Use the same distance per width from first entry through the gallery.
          const hold = reduce ? weights.titleBloom : .34;
          const letterSpan = reduce ? arrivalDelay : arrivalDelay * .8;
          const entryProgress = cardEntry();
          const cardDelay = letterSpan * entryProgress;
          const exitTail = reduce ? letterSpan - cardDelay : exitDistance(entryProgress, secondsPerWidth);
          const beforeBloom = weights.hero + weights.intro + weights.introSettle + weights.paperReveal;
          function measureRun() {
            const previous = beforeBloom + weights.titleBloom + arrivalDelay +
              secondsPerWidth * Math.max(1, cards.trackWidth / width) + 1;
            const pxPerUnit = (track.scrollWidth - innerWidth) / previous;
            run = contactRun(work, false, secondsPerWidth * pxPerUnit);
            remainingWidths = run.stop / width - 1;
            const start = beforeBloom + hold + cardDelay + secondsPerWidth * run.start / width;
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
          settle.current = () => {
            ScrollTrigger.update();
            if (!reduce) master.scrollTrigger?.getTween()?.progress(1);
            paint();
          };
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
          segment("peel", { peel: WORK_START_AT_PEEL, exit: entryProgress }, cardDelay);
          segment("peelFinish", { peel: 1 }, secondsPerWidth);
          master.to(approach, { exit: 1, duration: exitTail }, "peelFinish");
          master.addLabel("workPan");
          // The first viewport was already covered during peelFinish.
          master.to(approach, { pan: 1, duration: secondsPerWidth * remainingWidths }, "workPan");
          const pan = master.recent() as gsap.core.Tween;
          master.addLabel("contactReveal", timings.start);
          master.to(approach, {
            contact: 1, duration: timings.duration,
          }, "contactReveal");
          const handoff = master.recent() as gsap.core.Tween;
          if (import.meta.env.DEV) cards.check(workArrival(.35));

          // Change the lengths in place. The normalized pan lets the same
          // ticker drive both the track and hit areas across a lane change.
          let resizeTimer = 0;
          function repack() {
            const trigger = master.scrollTrigger!;
            const progress = trigger.progress;
            width = innerWidth;
            cards.layout();
            timings = measureRun();
            pan.duration(secondsPerWidth * remainingWidths);
            master.addLabel("contactReveal", timings.start);
            handoff.duration(timings.duration).startTime(timings.start);
            ScrollTrigger.refresh();
            lenis.resize();
            lenis.scrollTo(trigger.start + progress * (trigger.end - trigger.start),
              { immediate: true, force: true });
            master.progress(progress);
            paint();
            if (import.meta.env.DEV) cards.check(workArrival(.35));
          }
          function resize() {
            clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(repack, 150);
          }
          window.addEventListener("resize", resize);
          // Land with a 4vw gutter so the first caption is fully in view.
          master.addLabel("workStart", master.labels.workPan - .04 * secondsPerWidth);
          const stops = { home: "hero", intro: "paperReveal", selected: "titleBloom", work: "workStart" };
          destinations.current = (panel) => {
            if (panel === "selected" && !reduce) return edge;
            const trigger = master.scrollTrigger!;
            if (panel === "contact") return trigger.end;
            // At workPan the left edge of the gallery meets the viewport.
            const time = panel === "more"
              ? master.labels.workPan + secondsPerWidth * ((more.offsetLeft + more.offsetWidth / 2) / width - .5)
              : master.labels[stops[panel]] + (panel === "selected" ? .004 : 0);
            return trigger.start + (trigger.end - trigger.start) * time / master.duration();
          };
          function measureHandoff() {
            const trigger = master.scrollTrigger!;
            const unit = (trigger.end - trigger.start) / master.duration();
            entry = Math.ceil(trigger.start + master.labels.titleBloom * unit);
            edge = Math.floor(trigger.start + master.labels.peel * unit) - 1;
            previousY = scrollY;
          }
          ScrollTrigger.addEventListener("refresh", measureHandoff);
          measureHandoff();
          const prime = () => {
            // Finish a pending hash jump behind the loader instead of scrubbing into it.
            if (!reduce) master.scrollTrigger?.getTween()?.progress(1);
            const current = master.progress();
            const stopped = lenis.isStopped;
            if (!stopped) lenis.stop();
            for (const progress of [0.5, 1, current])
              master.progress(progress, true);
            paint();
            if (!stopped) lenis.start();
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
          const holdScreens = reduce ? 0 : .32;
          let bounds = sections.map((el) => ({
            top: el.offsetTop,
            height: el.offsetHeight,
          }));
          let endY = 0, cardStart = 0, entryProgress = 0, exitTail = 0, bloomDistance = 0;
          const readBounds = () => {
            track.style.transform = "";
            const portrait = viewport.h > viewport.w;
            entryProgress = cardEntry();
            const letterDistance = WORK_START_AT_PEEL * (!reduce && portrait ? 1.2 : 1) * viewport.svh;
            const approachHeight = portrait
              ? (1 - MOBILE_WORK_INSET) * viewport.h
              : (1 - WORK_START_AT_PEEL) * viewport.svh;
            sections[2].style.height = `${holdScreens * viewport.svh + letterDistance * entryProgress + approachHeight}px`;
            cards.layout();
            bounds = sections.map((el) => ({
              top: el.offsetTop,
              height: el.offsetHeight,
            }));
            run = contactRun(work, true, viewport.h);
            entry = bounds[2].top;
            edge = entry + Math.floor(holdScreens * viewport.svh);
            // Absorb toolbar travel inside the existing hold, without adding
            // scroll distance or delaying the start of the letter animation.
            const hold = edge - entry;
            const slack = viewport.isTouch
              ? Math.min(hold * .4, Math.max(8, viewport.lvh - viewport.svh)) : 0;
            bloomDistance = hold - slack;
            cardStart = bounds[3].top - approachHeight;
            // Portrait scrolls vertically. Landscape slides from the right to the card inset.
            const perViewport = portrait ? viewport.h : approachHeight / (1 - cards.firstCardLeft / viewport.w);
            exitTail = reduce ? letterDistance * (1 - entryProgress) : exitDistance(entryProgress, perViewport);
            endY = Math.round(run.start + run.length);
            const spacer = endY + viewport.h - bounds[4].top;
            sections[4].style.height = spacer + "px";
            bounds[4].height = spacer;
          };
          let lastY = scrollY;
          const update = () => {
            handoff();
            const y = sceneY();
            if (viewport.isTouch && innerWidth === viewport.w) lastY = scrollY;
            let i = bounds.findLastIndex((el) => el.top <= y + 1);
            i = Math.max(0, i);
            const current = i + (y - bounds[i].top) / bounds[i].height;
            approach.x = Math.max(0, current);
            approach.paper = clamp(current - 1);
            approach.bloom = reduce ? 0 : clamp((y - entry) / bloomDistance);
            const lead = clamp((y - edge) / (cardStart - edge));
            approach.exit = entryProgress * lead + (1 - entryProgress) * clamp((y - cardStart) / exitTail);
            const arrival = clamp((y - cardStart) / (bounds[3].top - cardStart));
            approach.peel = y < cardStart
              ? WORK_START_AT_PEEL * lead
              : WORK_START_AT_PEEL + (1 - WORK_START_AT_PEEL) * arrival;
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
          destinations.current = (panel) => {
            if (panel === "contact") return endY + toolbarInset();
            if (panel === "selected") return edge + toolbarInset();
            if (panel === "more") return work.offsetTop + more.offsetTop + (more.offsetHeight - innerHeight) / 2;
            return sections[panels.indexOf(panel)].offsetTop;
          };
          settle.current = update;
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
          cleanup();
          settle.current = () => {};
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
  }, [onProgress, wipe]);
  function go(panel: Panel, immediate = false) {
    const to = destinations.current?.(panel);
    if (to !== undefined)
      engine.current?.scrollTo(to, {
        userData: { navigation: true },
        duration: panel === "home" ? 1.6 + clamp(scrollY / Math.max(1, engine.current.limit)) : 1.05,
        easing: panel === "home" ? gsap.parseEase("expo.inOut") : undefined,
        force: true,
        immediate:
          immediate || matchMedia("(prefers-reduced-motion:reduce)").matches,
      });
  }
  return { go, engine, workCards, settle };
}
