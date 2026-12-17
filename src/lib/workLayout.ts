// Fractions of the corresponding viewport axis (caption is in CSS pixels).
export const SAFE_TOP = .06, SAFE_BOTTOM = .94;
export const CAPTION_H = (vh: number) => Math.max(36, Math.min(44, .036 * vh));
export const PAD_X = .04, PAD_Y = .05, GAP_TARGET = .06, GAP_JITTER = .015;
export const MIN_ADVANCE = .30, END_PADDING = .08;
export const LAYOUT_SEED = 993;
const PARALLAX = .04;
const PRESETS = {
  L: [.44, 16/10], M: [.32, 4/3], T: [.26, 3/4], S: [.22, 1],
  C43: [.24, 4/3], C11: [.18, 1],
} as const;
export type WorkSize = keyof typeof PRESETS;
const CYCLE: WorkSize[] = ["L","C43","C11","M","T","C43","S","C11","L","C43","M","C11"];

type Rect = {
  x: number; y: number; w: number; h: number;
  size: WorkSize; captionH: number; parallax: number;
};

export function parallaxX(left: number, w: number, factor: number, vw: number) {
  const center = left + w / 2 - vw / 2;
  return Math.max(-vw / 2, Math.min(vw / 2, center)) * factor;
}

export function packCards(cards: readonly { size?: WorkSize }[], vw: number, vh: number, seed: number) {
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return 2 * seed / 4294967296 - 1;
  };
  const rects: Rect[] = [];
  const top = SAFE_TOP * vh, bottom = SAFE_BOTTOM * vh, captionH = CAPTION_H(vh);
  const step = .005 * vw;
  let rightmost: Rect | undefined;

  for (let i = 0; i < cards.length; i++) {
    const prev = rects[i - 1];
    let index = i;
    let size = cards[i].size ?? CYCLE[index % CYCLE.length];
    // Explicit overrides take priority. Skip matching presets on either side.
    while (!cards[i].size && (prev?.size === size || cards[i + 1]?.size === size))
      size = CYCLE[++index % CYCLE.length];
    const [fraction, ratio] = PRESETS[size];
    const w = Math.min(vw * fraction, Math.max(1, bottom - top - captionH) * ratio);
    const h = w / ratio;
    const low = bottom - h - captionH;
    const ys = [top, low, (top + low) / 2].map(y =>
      Math.max(top, Math.min(low, y + random() * .04 * vh)));
    const gap = (GAP_TARGET + random() * GAP_JITTER) * vw;
    const factor = random() * PARALLAX;
    const minX = prev ? prev.x + MIN_ADVANCE * prev.w : 0;
    let x = Infinity, y = top, bestVariety = false;
    for (let lane = 0; lane < 3; lane++) {
      const candidate = ys[(i + lane) % 3];
      const varied = !prev || Math.abs(candidate - prev.y) >= .06 * vh;
      if (!varied && bestVariety) continue;

      // All placed rects start to our left. Jump over blocked half-vw
      // steps in one go, accounting for the caption below each image.
      let blockedUntil = minX;
      for (const other of rects) {
        if (candidate >= other.y + other.h + captionH + PAD_Y * vh ||
            candidate + h + captionH + PAD_Y * vh <= other.y) continue;
        blockedUntil = Math.max(blockedUntil, other.x + other.w + PAD_X * vw);
      }
      let left = minX + Math.ceil((blockedUntil - minX) / step) * step;
      if (prev && left >= prev.x + prev.w) left = Math.max(left, prev.x + prev.w + gap);
      if (left < x || (varied && !bestVariety)) {
        x = left; y = candidate; bestVariety = varied;
      }
    }
    // Positive advance already places the numbered DOM cards in visual order.
    const rect = { x, y, w, h, captionH, size, parallax: factor };
    rects.push(rect);
    if (!rightmost || x + w > rightmost.x + rightmost.w) rightmost = rect;
  }
  if (!rightmost) return { rects, trackWidth: 0 };
  // Anchor the two outside edges for exact arrival and contact padding.
  rects[0].parallax = rightmost.parallax = 0;
  return { rects, trackWidth: rightmost.x + rightmost.w + END_PADDING * vw };
}

export function assertPacking({ rects, trackWidth }: ReturnType<typeof packCards>, vw: number, vh: number) {
  let edge = 0, maxGap = 0, gaps = 0, widths = 0;
  const failures = new Set<string>();
  for (let i = 0; i < rects.length; i++) {
    const a = rects[i];
    if (a.y < SAFE_TOP * vh - .001 || a.y + a.h + a.captionH > SAFE_BOTTOM * vh + .001)
      failures.add("safe zone");
    maxGap = Math.max(maxGap, a.x - edge);
    edge = Math.max(edge, a.x + a.w);
    widths += a.w;
    if (i) gaps += a.x - rects[i - 1].x - rects[i - 1].w;
    for (let j = 0; j < i; j++) {
      const b = rects[j];
      const drift = (Math.abs(a.parallax) + Math.abs(b.parallax)) * vw / 2;
      if (a.x < b.x + b.w + drift && a.y < b.y + b.h + b.captionH && b.y < a.y + a.h + a.captionH)
        failures.add("parallax overlap");
    }
  }
  const maxEmptyRunVw = maxGap * 100 / vw;
  const avgGapRatio = rects.length < 2 ? 0 : (gaps / (rects.length - 1)) / (widths / rects.length);
  let minCardsVisible = rects.length, meanCoverage = 0;
  // Sample the fully entered work pan, excluding the title and contact transitions.
  for (let i = 0; i < 40; i++) {
    const offset = (trackWidth - vw) * (trackWidth > vw ? .05 + .90 * i / 39 : 1);
    let visible = 0;
    for (const r of rects) {
      const x = r.x - offset + parallaxX(r.x - offset, r.w, r.parallax, vw);
      const span = Math.min(vw, x + r.w) - Math.max(0, x);
      if (span <= 0) continue;
      visible++;
      meanCoverage += span * r.h / (vw * vh * 40);
    }
    minCardsVisible = Math.min(minCardsVisible, visible);
  }
  if (maxEmptyRunVw > 9) failures.add("maxEmptyRunVw");
  if (avgGapRatio > .30) failures.add("avgGapRatio");
  if (minCardsVisible < 2) failures.add("minCardsVisible");
  if (meanCoverage < .25) failures.add("meanCoverage");
  const report = { rects, trackWidth, maxEmptyRunVw, avgGapRatio, minCardsVisible, meanCoverage };
  if (failures.size) console.warn("Work packing missed " + [...failures].join(", "), report);
  else console.info("Work packing passed", report);
  return report;
}
