import { views } from "../lib/views";
import { butterflyField, readGlyph, type Perch } from "../lib/butterflies";
import { prepareGarden, warmupState } from "../lib/warmup";
import { layoutEvent, viewport } from "../lib/viewport";
import { useLayoutEffect, useRef, type ReactNode } from "react";

import gsap from "gsap";
import { clamp, createGarden, stemWidth, wind, type Line } from "../lib/garden";
import { drawStem, preparePaint } from "../lib/stemPaint";
import { bindAtlas, drawSprite, flowerCenter, type Atlas } from "../lib/botanicalAtlas";
import { gardenQuality } from "../lib/gardenStyle";

import {
  applyLetter, assignPieces, drawThread, letterXform, measureLetter, positionPiece,
} from "../lib/peel";

export function VineGarden({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current!,
      panel = root.closest<HTMLElement>(".panel")!,
      layers = [...root.querySelectorAll<HTMLCanvasElement>(".garden-canvas")],
      ctx = layers.map((c) => c.getContext("2d")!),
      bugs = butterflyField(root.querySelector(".butterflies")!);
    const motion = matchMedia("(prefers-reduced-motion:reduce)");
    const words = [...root.querySelectorAll<HTMLElement>(".title-line")];
    const shifts = [0,0];
    const measure = import.meta.env.DEV && new URLSearchParams(location.search).has("perf");
    const state = {g:0, target:0};
    panel.dataset.gardenReady = "false";
    let tree: ReturnType<typeof createGarden>;
    let pieces: ReturnType<typeof assignPieces> = [];
    let letters: ReturnType<typeof measureLetter>[] = [];
    const transforms: ReturnType<typeof letterXform>[] = [];
    let gradients: CanvasGradient[][] = [];
    let atlas: Atlas;
    let paint: ReturnType<typeof preparePaint>;
    let scale = 1, dpr = 1, lastDraw = 0;
    let left = 0, top = 0, width = 0, height = 0, fullClear = true;
    let alive = true, ready = false, dirty = true, painted = false;
    let nextDraw = 0, windT = 0, resizeTimer = 0;
    let peel = 0, titleVisible = false, dt = 0;
    const dev = window as Window & { __garden?: object };
    if(import.meta.env.DEV) {
      dev.__garden = Object.freeze({
        get g(){ return state.g; }, get target(){ return state.target; },
        get dt(){ return dt; },
        get windT(){ return windT; }, get peel(){ return peel; },
        get butterflies(){return bugs.counts();},get count(){return bugs.count;}
      });
    }
    function refresh(){
      const rect = panel.getBoundingClientRect();
      dpr = Math.min(2, devicePixelRatio);
      const masks: Parameters<typeof bugs.resize>[3] = [];
      for(const c of ctx){
        c.canvas.width=Math.round(rect.width*dpr);
        c.canvas.height=Math.round(rect.height*dpr);
        c.setTransform(dpr,0,0,dpr,0,0);
        c.imageSmoothingQuality = 'high';
      }
      const perches:Perch[]=[];
      const rows: ReturnType<typeof measureLetter>[][] = [[], []];
      const lines:Line[]=words.map((word,row)=>{
        const shift=Number(word.dataset.shift ?? 0);
        const slots=[...word.querySelectorAll<HTMLElement>(".title-slot")];
        const anchor=slots.findIndex(s=>s.textContent===(row ? "P" : "l"));
        const glyphs=slots.map(slot=>{
          const glyph=readGlyph(slot,shift,row);
          const letter = measureLetter(slot, row, shift);
          rows[row].push(letter);
          masks.push({
            row, contains: glyph.contains, left: letter.left, right: letter.right,
            top: glyph.baseline - glyph.cap, bottom: glyph.baseline + glyph.cap * .36,
          });
          perches.push(...glyph.perches);
          return glyph;
        });
        const glyph=glyphs[Math.max(0,anchor)];
        return {...glyph, dot: glyphs.find(g => g.dot)?.dot, right:word.getBoundingClientRect().right-shift-glyph.cap*.03};
      });
      tree = createGarden(lines);
      letters = rows.flat();
      pieces = assignPieces(tree.stems, rows, (lines[0].baseline + lines[1].xTop) / 2);
      scale = lines[1].cap / 200;
      // In the settled pose, only the stem bounds plus the longest sprite
      // and a wind allowance can contain paint. Clear swept frames in full.
      const points = tree.stems.flatMap(s => s.points);
      const padding = Math.ceil(64 * scale + 32);
      left = Math.floor(Math.min(...points.map(p => p.x))) - padding;
      top = Math.floor(Math.min(...points.map(p => p.y))) - padding;
      width = Math.ceil(Math.max(...points.map(p => p.x))) + padding - left;
      height = Math.ceil(Math.max(...points.map(p => p.y))) + padding - top;
      fullClear = true;
      paint = preparePaint(tree.stems, pieces, lines, masks);
      if (atlas) bindAtlas(atlas, pieces);
      gradients=tree.stems.map(s=>{
        const a=s.points[0],b=s.points[s.points.length-1];
        for(const o of s.ornaments){
          if (o.kind === "flower") {
            perches.push({ ...flowerCenter(o, scale), row:s.row, angle:0, flower:o.variant!==5 });
          }
        }
        return ctx.map((c,i)=>{
          const g=c.createLinearGradient(a.x,a.y,b.x,b.y);
          g.addColorStop(0,i?"#2a5d34":"#334f38");g.addColorStop(1,i?"#6fae5f":"#75946e");return g;
        });
      });
      bugs.resize(rect.width,rect.height,perches,masks);
      dirty=true;
    }
    function clear(){
      for (const c of ctx) {
        if (fullClear) c.clearRect(0,0,c.canvas.width/dpr,c.canvas.height/dpr);
        else c.clearRect(left,top,width,height);
      }
    }
    function render() {
      clear();
      painted = state.g > 0 && peel < 1;
      if (!painted) return;
      fullClear = peel > 0 || shifts[0] !== 0 || shifts[1] !== 0;
      tree.update(windT, motion.matches ? 0 : Math.min(6, viewport.w * .004));
      for (let i = tree.stems.length - 1; i >= 0; i--) {
        const stem = tree.stems[i];
        const reach = clamp((state.g - stem.start) / stem.duration);
        if (!reach) continue;
        const age = (state.g - stem.start) / stem.duration;
        const swell = motion.matches ? 1 : 1 + .045 * Math.sin(Math.PI * clamp((age - .85) / .3));
        for (let j = 0; j < pieces[i].length; j++) {
          const piece = pieces[i][j];
          if (reach <= piece.i0) break;
          const xf = transforms[piece.owner.rank];
          if (!xf.opacity) continue;
          const c = ctx[piece.layer], fill = gradients[i][piece.layer];
          const end = Math.min(reach, piece.i1);
          const { before, after } = piece;
          const startCut = before && before.owner !== piece.owner
            ? Math.min(1, 6 * (xf.lp + transforms[before.owner.rank].lp)) : 0;
          const endCut = after && after.owner !== piece.owner && end === piece.i1
            ? Math.min(1, 6 * (xf.lp + transforms[after.owner.rank].lp)) : 0;

          if (fullClear) {
            c.save();
            c.translate(shifts[stem.row], 0);
            if (startCut) drawThread(c, stem, piece, transforms, fill);
            positionPiece(c, piece, xf);
          }
          drawStem(c, stem, paint[i][j], end, startCut, endCut, swell);
          for (const child of piece.joints) {
            if (state.g <= child.start || reach < child.u) continue;
            const p = child.points[0];
            c.beginPath();
            c.arc(p.x, p.y, .55 * stemWidth(stem, child.u), 0, Math.PI * 2);
            c.fill();
          }
          for (const o of piece.ornaments) {
            const elapsed = state.g - o.start;
            if (elapsed <= 0 || o.t > reach) continue;
            const leaf = o.kind === "leaf";
            if (gardenQuality.level >= 1 && !leaf && o.kind !== "flower" && o.kind !== "bead") continue;
            const fast = leaf && (o.variant === 1 || o.variant === 3);
            const lag = o.kind === "berries" || o.kind === "flower" ? .32 : 0;
            const p = o.anchor;
            const flutter = Math.sin(windT * (fast ? 4.6 : 2.9) + o.phase) * (fast ? 2.5 : 1.2);
            const sway = motion.matches || o.kind === "bead" ? 0 :
              wind(windT - lag, p.x, p.y) * (3 + 4 * o.t) + flutter * (lag ? .36 : 1);
            drawSprite(c, atlas, o, scale, elapsed, p.angle + sway * Math.PI / 180,
              motion.matches, dpr);
          }
          if (fullClear) c.restore();
        }
      }
    }

    function tick(t: number, elapsedMs: number) {
      if (views.paused) return;
      const previousWind = windT;
      dt = Math.max(.000001, Math.min(.05, elapsedMs / 1000));
      windT += dt;
      if (import.meta.env.DEV) console.assert(windT > previousWind, "Wind clock stalled");
      if (!ready || document.hidden) return;

      const reduce = motion.matches;
      const peeling = peel > 0 && peel < 1;
      if (dirty || (peeling && !reduce)) {
        root.style.opacity = reduce ? String(1 - peel) : "";
        for (const letter of letters) {
          const xf = letterXform(letter, reduce ? 0 : peel);
          transforms[letter.rank] = xf;
          applyLetter(letter, xf);
        }
      }
      const changed = dirty;
      dirty = false;
      if (!atlas) return;
      const previousGrowth = state.g;
      // The title is fixed, so its viewport rect stays put even after the letters leave.
      // Freeze only growth, leaving the peel and butterfly clocks independent.
      if (reduce) state.g = 1;
      else if (titleVisible && warmupState.revealed) {
        // Retract within the shorter trip back through the heading.
        const step = state.target > state.g ? dt / 2.5 : dt;
        state.g += Math.max(-step, Math.min(step, state.target - state.g));
      }
      if (state.g < 1 && previousGrowth === 1) panel.dataset.gardenReady = "false";
      if (!titleVisible && !painted && !bugs.count) return;

      const scheduled = t >= nextDraw;
      if (scheduled) nextDraw = (t - nextDraw < 1 / 30 ? nextDraw : t) + 1 / 30;
      if (!titleVisible || !state.g) {
        if (painted) clear();
        painted = false;
      } else if ((!reduce && (peeling || scheduled)) || !painted ||
          (changed && (reduce || (peel === 0 && shifts[1] === 0))) || (reduce && state.g !== previousGrowth)) {
        const start = performance.now();
        render();
        if (state.g === 1 && panel.dataset.gardenReady !== "true")
          panel.dataset.gardenReady = "true";
        const duration = performance.now() - start;
        if (!reduce && state.g === 1)
          gardenQuality.sample(duration, Math.min(.05, t - lastDraw));
        lastDraw = t;
        if (measure && state.g === 1 && peel === 0)
          window.dispatchEvent(new CustomEvent("garden-draw", { detail: duration }));
      }
      if (scheduled || (changed && peel > .02 && bugs.count)) {
        const active = !reduce && state.target === 1 && state.g >= .85 && peel < .02;
        if (active || bugs.count) {
          const start = measure ? performance.now() : 0;
          bugs.draw(t, active, shifts, reduce);
          if (measure && active && bugs.count === 3)
            window.dispatchEvent(new CustomEvent("butterfly-draw", { detail: performance.now() - start }));
        }
      }
    }

    function sync() {
      const q = Number(panel.dataset.slide ?? 0);
      peel = clamp(Number(panel.dataset.exit ?? 0));
      words.forEach((word, row) => { shifts[row] = Number(word.dataset.shift ?? 0); });
      titleVisible = q > 0 && peel < 1;
      // Rewinding past the entire entrance starts a fresh visit. On the work
      // side, keep partial growth frozen for the return trip.
      if (q === 0 && !motion.matches) {
        state.g = 0;
        if (atlas) panel.dataset.gardenReady = "false";
      }
      state.target = q >= 1 ? Number(panel.dataset.growthTarget ?? 1) : 0;
      dirty = true;
    }
    gsap.ticker.add(tick);
    refresh();
    const warmWidth = viewport.w, warmHeight = viewport.h;
    prepareGarden(pieces).then(result => {
      if (!alive) {
        result.sheet.close();
        result.compact.close();
        return;
      }
      atlas = result;
      if (viewport.w !== warmWidth || viewport.h !== warmHeight) refresh();
      ready = true;
      sync();
    }, () => {
      // Keep the title and its exit usable if sprite decoding fails.
      if (!alive) return;
      panel.dataset.gardenReady = "true";
      ready = true;
      sync();
    });
    function resize(){
      if (viewport.isTouch) {
        if (ready) { refresh(); sync(); }
        return;
      }
      clearTimeout(resizeTimer);
      resizeTimer=window.setTimeout(()=>{if(ready){refresh();sync();}},100);
    }
    window.addEventListener(layoutEvent,resize);
    panel.addEventListener("gardensync",sync);
    document.addEventListener("visibilitychange",sync);
    motion.addEventListener("change",sync);
    return ()=>{
      alive=false;gsap.ticker.remove(tick);clearTimeout(resizeTimer);bugs.dispose();
      atlas?.sheet.close();
      atlas?.compact.close();
      if(import.meta.env.DEV)delete dev.__garden;
      window.removeEventListener(layoutEvent,resize);
      panel.removeEventListener("gardensync",sync);
      document.removeEventListener("visibilitychange",sync);
      motion.removeEventListener("change",sync);
    };
  }, []);
  return (
    <div className="title-block" ref={ref}>
      <canvas className="garden-canvas back" aria-hidden="true" />
      {children}
      <canvas className="garden-canvas front" aria-hidden="true" />
      <canvas className="butterflies" aria-hidden="true" />
    </div>
  );
}
