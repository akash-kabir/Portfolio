import { viewport } from "./viewport";
import {
  BLOOM_MAX, FILLER_DENSITY_CENTER, FILLER_DENSITY_PERIMETER,
  FILLER_MAX, LEAF_MAX, WAVE_AMPLITUDE,
} from "./gardenStyle";

export type Point = { x: number; y: number };
type Pose = Point & { angle: number };
export type Ornament = {
  kind: "leaf" | "flower" | "spray" | "fern" | "berries" | "bead"; t: number; angle: number; size: number; variant: number; phase: number;
};
export type Attachment = Ornament & {
  anchor: Pose; start: number; tint: number; twist: number; flip: boolean;
  stalk: number; direction: number; index: number;
};
export type Line = {
  root: Point; right: number; cap: number; baseline: number;
  dot?: Point; xTop: number;
  contains: (p: Point) => boolean;
};
type Layer = "front" | "back";
export type Stem = {
  id: string; kind: "primary" | "branch" | "twig" | "tendril"; parent: Stem | null;
  u: number; side: 1 | -1; forkAngle: number; length: number; w0: number; w1: number;
  layerBase: Layer; row: number; start: number; duration: number;
  arc: Float32Array; points: Pose[]; ornaments: Attachment[]; children: Stem[];
};

export const clamp = (x: number) => Math.max(0, Math.min(1, x));
const rad = Math.PI / 180;
const pose = (): Pose => ({ x: 0, y: 0, angle: 0 });
const tangentBlend = (x: number) => { const t = clamp(x); return t*t*(3-2*t); };
export const stemWidth = (s: Stem, t: number) => s.w0 + (s.w1 - s.w0) * t;

export function pointAt(stem: Stem, u: number, out: Pose) {
  const points = stem.points, at = clamp(u) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(at)), f = at - i;
  const a = points[i], b = points[i + 1];
  out.x = a.x + (b.x - a.x) * f;
  out.y = a.y + (b.y - a.y) * f;
  out.angle = Math.atan2(b.y - a.y, b.x - a.x);
  return out;
}
export function layerAt(s: Stem, u: number): Layer {
  const alternating = s.kind === "primary" ? Math.min(5, Math.floor(u * 6)) : 0;
  return alternating % 2 ? (s.layerBase === "front" ? "back" : "front") : s.layerBase;
}
export function wind(t: number, x: number, y: number) {
  const gust = .9 + .19*Math.sin(.26*t) + .11*Math.sin(.39*t+.7);
  return gust * (Math.sin(.8*t+.004*x) + .5*Math.sin(1.7*t+.011*y+1.3));
}

function calmZone(lines: Line[]) {
  const { dot, cap, xTop } = lines[1];
  return (p: Point) => {
    if (!dot) return false;
    const dx = Math.abs(p.x - dot.x) / cap;
    const dy = (p.y - dot.y) / cap;
    return (dx / .9) ** 2 + (dy / .7) ** 2 <= 1 ||
      (dx <= 1.2 && p.y >= lines[0].baseline && p.y <= xTop);
  };
}

function crowding(stems: Stem[], lines: Line[]) {
  const inside = calmZone(lines);
  const paths: Point[][] = [];
  let length = 0, blooms = 0, separation = Infinity;
  for (const stem of stems) {
    const samples: Point[] = [];
    for (let i = 1; i < stem.points.length; i++) {
      const a = stem.points[i - 1], b = stem.points[i];
      const p = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (!inside(p)) continue;
      samples.push(p);
      length += Math.hypot(a.x - b.x, a.y - b.y);
      for (const other of paths) for (const q of other)
        separation = Math.min(separation, Math.hypot(p.x - q.x, p.y - q.y));
    }
    if (samples.length) paths.push(samples);
    for (const o of stem.ornaments) {
      if (o.kind !== "flower") continue;
      const a = o.anchor.angle + o.angle * rad;
      const center = {
        x: o.anchor.x + (14 * Math.cos(a) + 12 * Math.sin(a)) * o.size,
        y: o.anchor.y + (14 * Math.sin(a) - 12 * Math.cos(a)) * o.size,
      };
      if (inside(o.anchor) || inside(center)) blooms++;
    }
  }
  const gap = Math.max(28 * viewport.h / 1080, .35 * lines[1].cap);
  const penalty = Math.max(0, paths.length - 2) + Math.max(0, blooms - 2) +
    Math.max(0, 1 - separation / gap);
  return { length, penalty, count: paths.length, blooms, separation };
}

export function createGarden(lines: Line[]) {
  const baseSeed = 137;
  let best = generate(lines, baseSeed);
  let score = crowding(best.stems, lines);
  let seed = baseSeed;
  for (let offset = 1; score.penalty && offset < 12; offset++) {
    const candidate = generate(lines, baseSeed + offset);
    const test = crowding(candidate.stems, lines);
    if (test.penalty < score.penalty || (test.penalty === score.penalty && test.length < score.length)) {
      best = candidate;
      seed = baseSeed + offset;
      score = test;
    }
  }
  const inside = calmZone(lines);
  let leaf = 0;
  for (const s of best.stems) {
    s.ornaments = s.ornaments.filter(o =>
      o.kind !== "leaf" || !inside(o.anchor) || leaf++ % 2 === 0);
  }
  best.decorate(inside);
  if (import.meta.env.DEV) {
    console.info("Garden calm zone", seed, JSON.stringify(score));
    best.validate();
  }
  return best;
}

function generate(lines: Line[], seed: number) {
  const stems: Stem[] = [];
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
  function add(row: number, parent: Stem | null, kind: Stem["kind"], u: number,
    side: 1 | -1, degrees: number, length: number) {
    const unit = lines[row].cap / 110;
    const w0 = parent ? .59 * stemWidth(parent,u) : 5.4 * unit;
    const s: Stem = {
      id: kind + stems.length, row, kind, parent, u, side, forkAngle: degrees * rad, length,
      w0, w1: w0 * (kind === "primary" ? .39 : .30),
      layerBase: parent ? layerAt(parent,u) : "back",
      start: parent ? parent.start + parent.duration*u + .15/3.2 : row*.035,
      duration: {primary:.32, branch:.17, twig:.11, tendril:.085}[kind],
      arc: new Float32Array(kind === "primary" ? 73 : 25),
      points: Array.from({length:kind === "primary" ? 73 : 25}, pose),
      children: [], ornaments: [],
    };
    parent?.children.push(s);
    stems.push(s);
    return s;
  }
  const flowering: Stem[] = [];
  lines.forEach((line,row) => {
    const primary = add(row,null,"primary",0,1,0,line.right - line.root.x);
    const positions = row ? [.055,.21,.55,.91] : [.06,.22,.73,.92];
    positions.forEach((u,i) => {
      const side = i === 1 ? (row ? 1 : -1) : (i+row)%2 ? 1 : -1;
      const connector = row === 1 && i === 2;
      const branch = add(row,primary,"branch",u,connector ? -1 : side,
        i === 0 ? 163 : connector ? 62 : 36+random()*24,
        primary.length*(i === 0 ? (row ? .18 : .4) : connector ? .44 : .18+random()*.13));
      // Move the extra fork down to the outer P branch, clear of the connector.
      const twigParent = connector ? primary.children[0] : branch;
      const twig = add(row,twigParent,"twig",connector ? .77 : .30+random()*.46,side===1 ? -1 : 1,
        42+random()*25,twigParent.length*(.27+random()*.17));
      const parent = i%2 || connector ? twig : branch;
      add(row,parent,"tendril",i===3 ? .66 : 1,side,48,Math.min(line.cap*.31, parent.length*.54));
      flowering.push(branch,twig);
    });
  });
  const blooms = [0,1,5,2,3,5,4,0,5,2,1,5,3,4,5];
  function ornament(s: Stem, kind: Ornament["kind"], t: number, i: number, variant: number) {
    const leaf = kind === "leaf";
    s.ornaments.push({
      tint: 0, twist: 1, flip: false, stalk: 0, direction: 0, index: 0,
      kind,t,variant,angle:(i%2 ? 1 : -1)*(27+random()*42), phase:random()*Math.PI*2,
      size: (leaf ? (1.07-.47*t)*(.8+random()*.42) : .69+random()*.29)*lines[s.row].cap/110,
      anchor:pose(),
      start:Math.max(s.start+s.duration*t+.025,leaf ? .64+.075*t : .80+.065*random()),
    });
  }
  for (const s of stems) {
    const count = {primary:13,branch:5,twig:3,tendril:0}[s.kind];
    for(let i=0;i<count;i++) ornament(s,"leaf",(i+.55)/count,i,0);
  }
  blooms.forEach((v,i)=>ornament(flowering[i],"flower",v===5 ? 1 : .81+random()*.18,i,v));

  const attachment = pose();
  function update(time: number, amplitude: number) {
    for (const s of stems) {
      const line = lines[s.row], parent=s.parent, pts=s.points, n=pts.length-1;
      if (parent) pointAt(parent,s.u,attachment);
      else Object.assign(attachment,line.root,{angle:0});
      let x=attachment.x, y=attachment.y;
      const base = attachment.angle;
      const sway = amplitude * wind(time,x,y) * Math.min(1,s.length/180);
      for(let i=0;i<=n;i++) {
        const u=i/n, p=pts[i];
        if (!parent) {
          x=line.root.x+s.length*u;
          y=line.root.y+line.cap*(.17*Math.sin(2*Math.PI*u)-.20*Math.sin(3.5*Math.PI*u));
          const dot = lines[1].dot;
          if (dot) {
            const cap = lines[1].cap;
            const dx = Math.abs(x - dot.x) / cap;
            const weight = tangentBlend((1.18 - dx) / .6) * tangentBlend(u / .16);
            const arc = .08 * Math.cos(dx * Math.PI);
            const boundary = dot.y + (s.row ? .86 + arc : -.84 - arc) * cap;
            const bend = s.row ? Math.max(0, boundary - y) : Math.min(0, boundary - y);
            y += weight * bend;
          }
        } else if(i) {
          const v=(i-.5)/n;
          const turn=s.kind==="tendril" ? s.forkAngle+v*5.8 : s.forkAngle+.16*v;
          let a=base+s.side*turn*tangentBlend(v/.12);
          if (s.row === 0 && parent.kind === "primary" && s.u === .06) {
            a = base + (-Math.PI + .34 * Math.sin(v * Math.PI) - base) * tangentBlend(v / .12);
          }
          if (s.row===1 && parent.kind==="primary" && s.u===.55) {
            // Guide the connector toward the upper baseline while retaining its parent's tangent at the joint.
            const direction = -1.40 + .41 * Math.sin(v * Math.PI * 2);
            a = base + (direction - base) * tangentBlend(v / .14);
          }
          x+=Math.cos(a)*s.length/n;
          y+=Math.sin(a)*s.length/n;
        }
        p.x=x+sway*u*u;
        const wave = parent || !amplitude ? 0 :
          WAVE_AMPLITUDE * line.cap / 200 * u * Math.sin(time * 1.15 - s.arc[i] * 9 + s.row);
        p.y=y+.43*sway*u*u + wave;
      }
      for(let i=0;i<=n;i++){
        const a=pts[Math.max(0,i-1)], b=pts[Math.min(n,i+1)];
        pts[i].angle=Math.atan2(b.y-a.y,b.x-a.x);
      }
      for(const o of s.ornaments) pointAt(s,o.t,o.anchor);
    }
  }
  update(0,0);
  for (const s of stems) {
    if (s.parent) continue;
    const pts = s.points;
    for (let i = 1; i < pts.length; i++) {
      s.arc[i] = s.arc[i-1] + Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
    }
    for (let i = 1; i < pts.length; i++) s.arc[i] /= s.arc[pts.length-1];
  }

  function decorate(inside: (p: Point) => boolean) {
    const cap = lines[1].cap;
    const centerX = (lines[1].root.x + lines[1].right) / 2;
    const centerY = (lines[0].baseline + lines[1].xTop) / 2;
    const occupied: Point[] = [];
    let leaves = 0, flowers = 0, fillers = 0;
    for (const stem of stems) {
      for (const o of stem.ornaments) {
        if (o.kind === "flower") {
          flowers++;
          occupied.push(o.anchor);
        } else leaves++;
      }
    }
    // Rank unused anchor sites once, with deterministic spacing between groups.
    const sites = stems.flatMap(stem => {
      if (stem.kind === "tendril") return [];
      const count = stem.kind === "primary" ? 27 : 10;
      return Array.from({ length: count }, (_, i) => {
        const u = (i + .4) / count;
        const p = pointAt(stem, u, pose());
        const edge = Math.max(Math.abs(p.x - centerX) / (1.5 * cap), Math.abs(p.y - centerY) / cap);
        const density = edge > .76 ? FILLER_DENSITY_PERIMETER : FILLER_DENSITY_CENTER;
        return { stem, u, p, priority: density * (.4 + random()) * (.8 + u * .4) };
      }).filter(site => !inside(site.p));
    });
    function place(kind: Ornament["kind"], variant: number) {
      let best = -1, score = 0;
      for (let i = 0; i < sites.length; i++) {
        const {p, priority} = sites[i];
        let distance = cap * .26;
        for (const q of occupied) distance = Math.min(distance, Math.hypot(p.x - q.x, p.y - q.y));
        if (priority * distance > score) {
          score = priority * distance;
          best = i;
        }
      }
      if (best < 0) return;
      const {stem, u, p} = sites.splice(best, 1)[0];
      occupied.push(p);
      ornament(stem, kind, u, best, variant);
      const o = stem.ornaments.at(-1)!;
      o.angle = (Math.atan2(p.y - centerY, p.x - centerX) - p.angle) / rad + random() * 38 - 19;
      if (kind !== "flower") o.start = Math.max(stem.start + u * stem.duration + .025, .72 + .08 * random());
    }
    for (const variant of [6, 7, 8, 6, 7, 8, 5]) {
      if (flowers >= BLOOM_MAX) break;
      place("flower", variant);
      flowers++;
    }
    for (let i = 0; i < 10; i++) {
      if (fillers < FILLER_MAX) { place("spray", i % 2); fillers++; }
      if (i < 8 && fillers < FILLER_MAX) { place("fern", i % 2); fillers++; }
      if (i < 5 && fillers < FILLER_MAX) { place("berries", i % 2); fillers++; }
    }
    let index = 0;
    const hues = Array<number>(9).fill(0);
    for (const stem of stems) {
      if (stem.kind === "tendril") {
        for (const u of [.42, .78]) {
          ornament(stem, "bead", u, index, 0);
          stem.ornaments.at(-1)!.start = stem.start + stem.duration * u;
        }
      }
      for (const child of stem.children) {
        if (child.kind !== "branch" || leaves + 2 > LEAF_MAX || inside(child.points[0])) continue;
        for (const side of [0, 1]) ornament(stem, "leaf", child.u, side, 0);
        leaves += 2;
      }
      stem.ornaments.sort((a,b) => a.t - b.t);
      let leafIndex = 0;
      for (const o of stem.ornaments) {
        o.index = index++;
        o.flip = leafIndex % 2 === 1;
        if (o.kind === "leaf") {
          const choice = random();
          o.variant = choice < .1 ? 3 : choice < .32 ? 2 :
            (o.t > .75 || (!stem.parent && choice < .78)) ? 1 : 0;
          o.tint = Math.min(2, Math.floor(o.t * 3));
          o.twist = .85 + random() * .15;
          o.size = (1.13 - .48 * o.t) * (.75 + .5 * random());
          if (stem.children.some(c => c.u === o.t)) o.size *= .63;
          o.start += leafIndex++ * .025 / 3.2;
        } else if (o.kind === "flower") {
          o.tint = hues[o.variant]++ % 2;
          o.size = o.variant === 5 ? .49 + .15 * random() : .73 + .45 * random();
          o.stalk = 6 + 22 * random();
        } else {
          o.size = .7 + .3 * random();
          o.stalk = 9;
        }
      }
    }
    update(0, 0);
    if (import.meta.env.DEV) console.info("Garden leaves, blooms, fillers", leaves, flowers, fillers);
  }

  function validate() {
    if (!import.meta.env.DEV) return;
    function assertAttached() {
      let violations=0;
      const expected=pose();
      for(const s of stems) {
        if(s.parent) {
          pointAt(s.parent,s.u,expected);
          if(Math.hypot(s.points[0].x-expected.x,s.points[0].y-expected.y)>=.5) violations++;
        } else if(s.kind!=="primary" || !lines[s.row].contains(s.points[0])) violations++;
        for(const o of s.ornaments) {
          pointAt(s,o.t,expected);
          if(Math.hypot(o.anchor.x-expected.x,o.anchor.y-expected.y)>=.5) violations++;
        }
      }
      console.info("Garden attachment violations",violations);
      console.assert(violations===0,"Detached garden geometry");
    }
    assertAttached();
    update(9.4,9);
    assertAttached();
    update(0,0);
  }
  return {stems,update,validate,decorate};
}
