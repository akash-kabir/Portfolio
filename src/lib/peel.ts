import { viewport } from "./viewport";
import { site } from "../data/site";
import { clamp, pointAt, stemWidth, type Point, type Stem } from "./garden";

const rad = Math.PI / 180;
const letterCount = site.projectTitle.join("").length;
function variation(seed: number) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return 2 * (value - Math.floor(value)) - 1;
}

export function measureLetter(slot: HTMLElement, row: number, shift: number) {
  // The slot stays put while its inner span peels.
  const box = slot.getBoundingClientRect();
  const rank = Number(slot.dataset.order);
  const x = box.left - shift + box.width / 2;
  const portrait = viewport.h > viewport.w;
  const spread = (x - viewport.w / 2) / viewport.w;
  return {
    element: slot.querySelector<HTMLElement>(".title-letter")!,
    row, rank, left: box.left - shift, right: box.right - shift,
    x, y: box.top + box.height / 2,
    // Start Projects as Selected fans out, while both words are still legible.
    portrait,
    start: portrait ? row * .24 + Math.abs(spread) * .3 : .03 + rank / letterCount * .62,
    travelX: portrait ? spread * viewport.w * .9 : variation(2 * rank) * .01 * viewport.w,
    travelY: portrait
      ? -viewport.h * (.15 + variation(2 * rank) * .065)
      : (row ? 1 : -1) * Math.min(160, Math.max(90, .14 * viewport.h)),
    rotation: variation(2 * rank + 1) * 7 * rad,
  };
}
type Letter = ReturnType<typeof measureLetter>;

export function letterXform(letter: Letter, peel: number) {
  const progress = clamp((peel - letter.start) / (letter.portrait ? .62 : .35));
  const lp = letter.portrait ? progress * (2 - progress) : 1 - (1 - progress) ** 3;
  const fade = clamp(2 * lp - 1);
  return {
    lp, dx: letter.travelX * lp, dy: letter.travelY * lp,
    rot: letter.rotation * lp, opacity: 1 - fade * fade * (3 - 2 * fade),
  };
}
type Transform = ReturnType<typeof letterXform>;

export function applyLetter(letter: Letter, transform: Transform) {
  const { dx, dy, rot, lp, opacity } = transform;
  const style = letter.element.style;
  style.transform = lp ? `translate3d(${dx}px,${dy}px,0) rotate(${rot}rad)` : "";
  style.opacity = lp ? String(opacity) : "";
  style.visibility = lp === 1 ? "hidden" : "";
  style.willChange = lp > 0 && lp < 1 ? "transform, opacity" : "";
}

type Piece = {
  stemId: string;
  i0: number;
  i1: number;
  owner: Letter;
  layer: number;
  twist: number;
  ornaments: Stem["ornaments"];
  joints: Stem[];
  before?: Piece;
  after?: Piece;
};

function pieceAt(pieces: Piece[], u: number) {
  return pieces.find(piece => u < piece.i1) ?? pieces[pieces.length - 1];
}

function nearest(letters: Letter[], x: number) {
  const distance = (l: Letter) => Math.max(l.left - x, x - l.right, 0);
  return letters.reduce((a, b) => {
    const delta = distance(a) - distance(b);
    if (delta === 0) return Math.abs(a.x - x) < Math.abs(b.x - x) ? a : b;
    return delta < 0 ? a : b;
  });
}

// The main vines run left to right. Keep each "t" on one side of the
// vine by delaying the depth change until the far edge of its letter slot.
function layerCuts(stem: Stem, letters: Letter[]) {
  if (stem.kind !== "primary") return [];
  const left = stem.points[0].x;
  const upright = letters.find(letter => letter.element.textContent === "t");
  return [1, 2, 3, 4, 5].map(step => {
    const u = step / 6;
    const x = left + stem.length * u;
    return upright && x >= upright.left && x < upright.right
      ? (upright.right - left) / stem.length : u;
  });
}

// Use normalized sample indices, including fractional cuts. Split at layer
// boundaries and the line gap first, then subdivide each run by arc length.
function cuts(stem: Stem, mid: number, layers: number[]) {
  const points = stem.points;
  const n = points.length - 1;
  const lengths = [0];
  const boundaries = [0, ...layers, 1];
  for (let i = 1; i <= n; i++) {
    const a = points[i - 1], b = points[i];
    lengths.push(lengths[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    if ((a.y < mid) !== (b.y < mid)) {
      boundaries.push((i - 1 + (mid - a.y) / (b.y - a.y)) / n);
    }
  }
  boundaries.sort((a, b) => a - b);
  function lengthAt(u: number) {
    const i = Math.min(n - 1, Math.floor(u * n));
    return lengths[i] + (lengths[i + 1] - lengths[i]) * (u * n - i);
  }
  const result = [0];
  const size = 70 * viewport.h / 1080;
  for (let i = 1; i < boundaries.length; i++) {
    const from = boundaries[i - 1], to = boundaries[i];
    if (to - from < 1e-6) continue;
    const base = lengthAt(from), length = lengthAt(to) - base;
    const count = Math.max(1, Math.round(length / size));
    for (let k = 1; k < count; k++) {
      const d = base + length * k / count;
      const j = lengths.findIndex(v => v >= d);
      result.push((j - 1 + (d - lengths[j - 1]) / (lengths[j] - lengths[j - 1])) / n);
    }
    result.push(to);
  }
  return result;
}

export function assignPieces(stems: Stem[], rows: Letter[][], mid: number) {
  const byStem = new Map<Stem, Piece[]>();
  const midpoint = { x: 0, y: 0, angle: 0 };
  return stems.map((stem, index) => {
    const parent = stem.parent ? pieceAt(byStem.get(stem.parent)!, stem.u) : undefined;
    parent?.joints.push(stem);
    const pieces: Piece[] = [];
    const inherited = stem.kind === "tendril" ? parent : undefined;
    const layers = layerCuts(stem, rows[stem.row]);
    const limits = inherited ? [0, 1] : cuts(stem, mid, layers);
    let depth = 0;
    for (let i = 1; i < limits.length; i++) {
      const i0 = limits[i - 1], i1 = limits[i];
      const u = (i0 + i1) / 2;
      while (depth < layers.length && u >= layers[depth]) depth++;
      pointAt(stem, u, midpoint);
      const owner = inherited?.owner ?? nearest(rows[midpoint.y < mid ? 0 : 1], midpoint.x);
      const previous = pieces.at(-1);
      const before = previous ?? parent;
      const piece: Piece = {
        stemId: stem.id, i0, i1, owner, before,
        layer: parent?.layer ?? depth % 2,
        // Adjacent pieces on the same letter stay welded, even across layers.
        twist: before?.owner === owner ? before.twist : variation(100 * index + i) * 5 * rad,
        ornaments: [], joints: [],
      };
      if (previous) previous.after = piece;
      pieces.push(piece);
    }
    for (const o of stem.ornaments) pieceAt(pieces, o.t).ornaments.push(o);
    byStem.set(stem, pieces);
    return pieces;
  });
}

export function positionPiece(c: CanvasRenderingContext2D, piece: Piece, xf: Transform) {
  const { x, y } = piece.owner;
  c.globalAlpha = xf.opacity;
  c.translate(x + xf.dx, y + xf.dy);
  c.rotate(xf.rot + piece.twist * xf.lp);
  c.translate(-x, -y);
}

function endpoint(piece: Piece, xf: Transform, p: Point) {
  const { x, y } = piece.owner;
  const angle = xf.rot + piece.twist * xf.lp;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return {
    x: x + xf.dx + (p.x - x) * cos - (p.y - y) * sin,
    y: y + xf.dy + (p.x - x) * sin + (p.y - y) * cos,
  };
}

export function drawThread(c: CanvasRenderingContext2D, stem: Stem, piece: Piece,
  transforms: Transform[], fill: CanvasGradient) {
  const before = piece.before;
  if (!before || before.owner === piece.owner) return;
  const a = transforms[before.owner.rank], b = transforms[piece.owner.rank];
  const alpha = Math.min(a.opacity, b.opacity);
  if (!alpha || !(a.lp || b.lp)) return;
  const cut = pointAt(stem, piece.i0, { x: 0, y: 0, angle: 0 });
  const p = endpoint(before, a, cut), q = endpoint(piece, b, cut);
  const d = Math.hypot(p.x - q.x, p.y - q.y);
  const limit = .12 * viewport.h;
  if (d >= limit || d < .01) return;
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = fill;
  c.lineCap = "round";
  c.lineWidth = stemWidth(stem, piece.i0) * (1 - d / limit) ** 1.5;
  c.beginPath();
  c.moveTo(p.x, p.y);
  c.quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 + d * .14, q.x, q.y);
  c.stroke();
  c.restore();
}
