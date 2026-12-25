// Fractions of the corresponding viewport axis (caption is in CSS pixels).
export const SAFE_TOP = .06, SAFE_BOTTOM = .94;
export const CAPTION_H = (vh: number) => Math.max(36, Math.min(44, .036 * vh));
const ART_ASPECT = 16 / 10;
const GAP_X = .04, END_PADDING = .08;
const PARALLAX = .012;

export function parallaxX(left: number, w: number, factor: number, vw: number) {
  const center = left + w / 2 - vw / 2;
  return Math.max(-vw / 2, Math.min(vw / 2, center)) * factor;
}

export function packCards(count: number, vw: number, vh: number) {
  const top = SAFE_TOP * vh, captionH = CAPTION_H(vh);
  const bottom = SAFE_BOTTOM * vh - captionH;
  // Aim for 36vw. Keep the stagger on short screens and fill taller ones.
  const target = Math.max(.36 * vw, .30 * vh * ART_ASPECT);
  const w = Math.min(target, .45 * vw, .46 * vh * ART_ASPECT, Math.max(1, bottom - top) * ART_ASPECT);
  const h = w / ART_ASPECT;
  const step = w + GAP_X * vw;
  const rects = Array.from({ length: count }, (_, i) => ({
    x: i * step,
    y: i % 2 ? bottom - h : top,
    w, h, captionH,
    // Anchor the first and last cards to the title and contact transitions.
    parallax: i === 0 || i === count - 1 ? 0 : (i % 2 ? -PARALLAX : PARALLAX),
  }));
  const trackWidth = count ? (count - 1) * step + w + END_PADDING * vw : 0;
  return { rects, trackWidth };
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
    if (Math.abs(a.w - ART_ASPECT * a.h) > .001) failures.add("artwork ratio");
    if (i) {
      const b = rects[i - 1];
      const gap = a.x - b.x - b.w;
      gaps += gap;
      const drift = (Math.abs(a.parallax) + Math.abs(b.parallax)) * vw / 2;
      if (gap <= drift) failures.add("horizontal overlap");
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
