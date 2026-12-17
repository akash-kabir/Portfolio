import { bakeButterflies, drawWings, seeded, type WingPose } from "./butterflySprites";
import { gardenQuality } from "./gardenStyle";

export type Perch = { x: number; y: number; angle: number; row: number; flower?: boolean };
export function readGlyph(slot: HTMLElement, shift: number, row: number) {
  const rect = slot.getBoundingClientRect(),
    style = getComputedStyle(slot),
    side = 96,
    c = document.createElement("canvas");
  c.width = c.height = side;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.font = "80px " + style.fontFamily;
  const text = slot.textContent ?? "",
    m = g.measureText(text),
    baseline = 78;
  g.fillText(text, 5, baseline);
  const pixels = g.getImageData(0, 0, side, side).data,
    solid = (n: number) => pixels[n * 4 + 3] > 100;
  const outside = new Uint8Array(side * side),
    queue = [0];
  outside[0] = 1;
  for (let k = 0; k < queue.length; k++) {
    const n = queue[k];
    for (const v of [n - 1, n + 1, n - side, n + side])
      if (
        v >= 0 &&
        v < outside.length &&
        !outside[v] &&
        !solid(v) &&
        Math.abs((v % side) - (n % side)) <= 1
      ) {
        outside[v] = 1;
        queue.push(v);
      }
  }
  const marker = document.createElement("i");
  marker.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  slot.append(marker);
  const base = marker.getBoundingClientRect().top;
  marker.remove();
  const result: Perch[] = [],
    scale = parseFloat(style.fontSize) / 80;
  function perch(x: number, y: number, slope: number) {
    result.push({
      x: rect.left - shift + (x - 5) * scale,
      y: base + (y - baseline) * scale,
      angle: Math.atan(slope), row,
    });
  }
  let prev = -1;
  for (let x = 6; x < Math.min(94, Math.ceil(m.width) + 6); x++) {
    let y = 0;
    while (y < 95 && !solid(y * side + x)) y++;
    if (y < 95 && prev >= 0 && Math.abs(y - prev) < 0.47 && x % 4 === 0)
      perch(x, y, y - prev);
    prev = y;
    for (let h = y + 1; h < 94; h++) {
      const n = h * side + x;
      if (x % 6 === 0 && !outside[n] && !solid(n) && solid(n + side))
        perch(x, h, 0);
    }
  }
  const cap = m.actualBoundingBoxAscent * scale;
  const anchorY = baseline - Math.round(m.actualBoundingBoxAscent * .15);
  let best = -1, bestDistance = Infinity;
  // Prefer fully opaque samples in the left upright, near the target baseline.
  for (let y=0; y<side; y++) for(let x=5; x<Math.min(side,5+m.width); x++) {
    if(pixels[(y*side+x)*4+3] < 245) continue;
    const d = Math.abs(y-anchorY)*4 + Math.abs(x-(5+.17*m.width));
    if(d<bestDistance){best=y*side+x; bestDistance=d;}
  }
  const left = rect.left-shift;
  const root = {x:left+(best%side+.5-5)*scale,y:base+(Math.floor(best/side)+.5-baseline)*scale};
  function contains(p: {x:number;y:number}) {
    const x=Math.floor((p.x-left)/scale+5), y=Math.floor((p.y-base)/scale+baseline);
    return pixels[(y*side+x)*4+3] >= 245;
  }
  // The first connected run of ink rows in a lowercase j is its dot.
  let dot;
  if (text === "j") {
    let xSum = 0, ySum = 0, count = 0;
    for (let y = 0; y < side; y++) {
      const previous = count;
      for (let x = 0; x < side; x++) {
        if (!solid(y * side + x)) continue;
        xSum += x + .5;
        ySum += y + .5;
        count++;
      }
      if (count && count === previous) break;
    }
    if (count) dot = {
      x: left + (xSum / count - 5) * scale,
      y: base + (ySum / count - baseline) * scale,
    };
  }
  const xTop = base - g.measureText("x").actualBoundingBoxAscent * scale;
  return {perches:result,root,contains,baseline:base,cap,dot,xTop};
}

type PoseName = "open" | "mid" | "closed" | "flight";
type Mask = { row: number; left: number; right: number; top: number; bottom: number; contains(p: { x: number; y: number }): boolean };
const tau = 2 * Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x); };
const span = [42, 36, 45, 39];

function makeBug() {
  return {
    id: 0, species: 0, state: "flying" as "flying" | "perched" | "departing",
    x: 0, y: 0, angle: 0, fromX: 0, fromY: 0, fromAngle: 0,
    to: -1, start: 0, duration: 0, until: 0, landed: 0, height: 0, size: 1,
    phase: 0, seed: 0, glideAt: 0, glideLength: 0, burstAt: 0, flee: false,
    arriving: false, beat: 0, rate: 0, tilt: 0, twitch: 0, probe: 0,
    pose: { fore: 1, hind: 1, side: 0, skew: 0 } as WingPose,
    previous: { fore: 1, hind: 1, side: 0, skew: 0 } as WingPose,
    frozen: undefined as PoseName | undefined,
    turn: new Float32Array(12), distance: new Float32Array(49),
  };
}
type Bug = ReturnType<typeof makeBug>;

function glide(b: Bug, seconds: number) {
  const u = (seconds - b.glideAt) / b.glideLength;
  return smooth(u * 5) * smooth((1 - u) * 5);
}

function plan(b: Bug, random: () => number, distance: number, scale: number) {
  b.glideLength = .2 + .3 * random();
  b.glideAt = b.flee || random() < .37 ? -1 : b.duration * (.29 + .2 * random());
  b.burstAt = .36 + .33 * random();
  let turn = 0;
  for (let i = 0; i < b.turn.length; i++) {
    turn = .5 * turn + random() - .5;
    b.turn[i] = turn;
  }
  // Integrate a varying cruise speed once. Normalization preserves both
  // the original destination and the exact time reserved for the flight.
  const path = b.distance, n = path.length - 1;
  let length = 0;
  for (let i = 1; i <= n; i++) {
    const v = (i - .5) / n;
    const sprint = 1 + .4 * smooth(1 - Math.abs(v - b.burstAt) / .12);
    const speed = (82 + 26 * Math.sin(11 * v + b.seed)) * sprint * (1 - .45 * glide(b, v * b.duration));
    const cruise = b.flee ? speed * 1.6 : Math.max(40, Math.min(120, speed));
    const ramp = smooth(v / .18) * smooth((.91 - v) / .21);
    length += cruise * scale * ramp;
    path[i] = length;
  }
  for (let i = 1; i <= n; i++)path[i] /= length;
  b.tilt = Math.min(1, distance / (120 * scale));
}

function travel(b: Bug, t: number, tx: number, ty: number, normal: number, scale: number) {
  const elapsed = t - b.start, v = clamp(elapsed / b.duration);
  const departure = b.state === "departing";
  const at = v * (b.distance.length - 1), i = Math.min(b.distance.length - 2, Math.floor(at));
  const u = departure ? smooth(v) : b.distance[i] + (b.distance[i + 1] - b.distance[i]) * (at - i);
  const k = v * (b.turn.length - 1), j = Math.min(b.turn.length - 2, Math.floor(k));
  const turn = b.turn[j] + (b.turn[j + 1] - b.turn[j]) * smooth(k - j);
  const dx = tx - b.fromX, dy = ty - b.fromY;
  const length = Math.max(1, Math.hypot(dx, dy));
  const climb = smooth((v - .035) / .22);
  const approach = smooth((.88 - v) / .29);
  const airborne = climb * approach;
  const landing = smooth((v - .68) / .19) * smooth((1 - v) / .086);
  const flutter = Math.sin(elapsed * 9.5 + b.seed * 2) * landing;
  const bob = (6 + 6 * b.tilt) * Math.sin(elapsed * tau * (1.2 + .2 * b.phase) + b.seed);
  const drift = turn * scale * 45 * airborne;
  const sink = glide(b, elapsed) * 7;
  b.x = b.fromX + dx * u - dy / length * drift;
  b.y = b.fromY + dy * u + dx / length * drift;
  b.y += scale * ((bob + sink - 44) * airborne - 12 * landing + 1.6 * flutter);
  const takeoff = smooth(v / .07) * smooth((.28 - v) / .18);
  const turnRate = (b.turn[j + 1] - b.turn[j]) * 6 * (k - j) * (1 - (k - j));
  const bank = Math.max(-1, Math.min(1, turnRate * 1.45)) * .209;
  b.angle = b.fromAngle + (normal - b.fromAngle) * smooth(v) + bank * airborne - .16 * takeoff;
  b.height = departure ? 1 : b.arriving ? approach : airborne + .13 * landing;
  return v;
}

// One asymmetric wing stroke. The upstroke occupies 60% of each cycle.
function strokeWidth(beat: number) {
  const phase = beat - Math.floor(beat);
  const u = phase < .6 ? phase / .6 : (1 - phase) / .4;
  const theta = smooth(u) * Math.PI / 2;
  return Math.abs(Math.cos(theta));
}

function animate(b: Bug, t: number, dt: number, perched: boolean) {
  const pose = b.pose, old = b.previous;
  old.fore = pose.fore; old.hind = pose.hind; old.side = pose.side; old.skew = pose.skew;
  const age = t - b.landed, elapsed = t - b.start;
  const v = clamp(elapsed / b.duration);
  const landing = b.state === "departing" ? 0 : smooth((v - .7) / .16);
  const hover = smooth((v - .84) / .045) * smooth((.97 - v) / .045);
  const takeoff = 1 - smooth((elapsed - .32) / .12);
  const pause = b.state === "departing" ? 0 : glide(b, elapsed);
  const hz = 7 + 2 * Math.sin(b.seed) ** 2;
  b.rate = perched ? 0 : b.state === "departing" ? 9 :
    ((hz + (9 - hz) * takeoff) * (1 - landing) + (4.6 + 3.6 * hover) * landing) * (1 - pause);
  b.beat += dt * b.rate;
  const fold = perched ? smooth(age / .5) : 0;
  const basker = b.species === 0 || b.species === 2;
  const pulse = .5 - .5 * Math.cos(tau * age / (3 + 1.5 * b.phase));
  const bask = basker ? smooth((age - .55) / 1.05) * smooth((b.until - t) / .55) : 0;
  const rest = .035 + .088 * pulse + bask * (.92 - .11 * pulse);
  const high = landing * .43 + pause * .9;
  const width = strokeWidth(b.beat);
  const open = width + (1 - width) * high;
  pose.fore = open + (rest - open) * fold;
  const lag = strokeWidth(b.beat - .12);
  pose.hind = (lag + (1 - lag) * high) * (1 - fold) + rest * fold;
  pose.skew = .105 * Math.sin(tau * b.beat) * (1 - fold) * (1 - pause);
  // Limit the change per displayed frame even when the beat skips edge-on.
  const ventral = smooth((.27 - pose.fore) / .19);
  pose.side += Math.max(-.46, Math.min(.46, ventral - pose.side));
  const twitch = smooth((Math.sin(age * 2.6 + b.seed) - .26) * 3);
  b.twitch = perched ? .105 * twitch * Math.sin(age * 6 + b.seed) : 0;
  b.probe = perched && age > .2 && age < 1.95 ? .5 - .5 * Math.cos(tau * (age - .2) / 1.75 * (2 + b.id % 2)) : 0;
}

export function butterflyField(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d")!;
  const art = bakeButterflies();
  const random = seeded(137);
  const fleet: Bug[] = [], pool = Array.from({ length: 6 }, makeBug);
  const species = [0, 1, 2, 3];
  const sample = { x: 0, y: 0 };
  let perches: Perch[] = [], masks: Mask[] = [];
  let width = 1, height = 1, scale = 1, last = 0, px = -9999, py = -9999;
  let wasActive = false;
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "touch") { px = e.clientX; py = e.clientY; }
  };
  window.addEventListener("pointermove", move, { passive: true });

  function fly(b: Bug, t: number, shifts: number[], flee = false) {
    let destination = -1, seen = 0;
    for (let i = 0; i < perches.length; i++) {
      if (i === b.to) continue;
      let taken = false;
      for (const other of fleet) if (other !== b && other.state !== "departing" && other.to === i) taken = true;
      if (taken) continue;
      const p = perches[i];
      if (flee && Math.hypot(p.x + shifts[p.row] - px, p.y - py) < 200) continue;
      if (random() * ++seen < 1) destination = i;
    }
    b.arriving = b.to < 0;
    b.to = destination < 0 ? Math.max(0, b.to) : destination;
    b.start = t; b.fromX = b.x; b.fromY = b.y; b.fromAngle = b.angle;
    b.state = "flying"; b.flee = flee;
    b.duration = flee ? 1.7 : 2.5 + random() * 2;
    const p = perches[b.to];
    plan(b, random, Math.hypot(p.x - b.x, p.y - b.y), scale);
  }
  function launch(id: number, t: number, shifts: number[]) {
    const b = pool.pop()!;
    b.id = id; b.species = species[id];
    b.size = Math.max(34, Math.min(46, span[b.species] * (.88 + random() * .24))) / 42;
    b.x = width + 22 + id * 13; b.y = -16 - id * 9; b.to = -1;
    b.angle = 0; b.height = 1; b.frozen = undefined;
    b.phase = random() * 2; b.seed = b.phase * Math.PI; b.beat = random();
    b.pose.fore = b.pose.hind = 1; b.pose.side = b.pose.skew = 0;
    fleet.push(b);
    fly(b, t, shifts);
  }

  function onInk(x: number, y: number, shifts: number[]) {
    for (let i = 0; i < masks.length; i++) {
      const mask = masks[i];
      sample.x = x - shifts[mask.row]; sample.y = y;
      if (sample.x >= mask.left && sample.x <= mask.right && y >= mask.top && y <= mask.bottom && mask.contains(sample))
        return true;
    }
    return false;
  }

  function paint(b: Bug, shifts: number[], perched: boolean) {
    const q = gardenQuality.level, fine = q < 2;
    const size = b.size * scale * (1 + .06 * b.height);
    const pose = b.pose, wings = art.wings[b.species];
    const pitch = perched ? 0 : .07 * Math.sin(tau * b.beat);
    const x = b.x, y = b.y - 12 * size + (perched ? 0 : 2 * scale * (1 - 2 * pose.fore));
    const offset = (2 + 14 * b.height) * scale;
    if (!onInk(x, y, shifts) && !onInk(x + offset, y + offset, shifts)) {
      c.save();
      c.translate(x + offset, y + offset);
      c.rotate(b.angle);
      c.scale(size * (q < 3 ? .7 + .3 * pose.fore : 1), size);
      c.globalAlpha = .30 - .20 * b.height;
      c.drawImage(art.shadow, -28, -22, 56, 48);
      c.restore();
    }
    c.save();
    c.translate(x, y);
    c.rotate(b.angle + pitch);
    c.scale(size, size);
    if (perched) c.drawImage(art.legs, -9, -2, 18, 16);
    if (q === 0 && b.rate >= 7 && !b.frozen) drawWings(c, wings, b.previous, fine, .22);
    drawWings(c, wings, pose, fine, 1);
    c.drawImage(art.body, -4, -7, 8, 20);
    if (perched && perches[b.to].flower && b.probe > 0) {
      c.save();
      c.translate(0, -4);
      c.scale(b.probe, b.probe);
      c.drawImage(art.probe, -11, -2, 14, 21);
      c.restore();
    }
    c.translate(0, -4);
    for (let sign = -1; sign <= 1; sign += 2) {
      c.save();
      c.scale(sign, 1);
      c.rotate(b.twitch);
      c.drawImage(art.antenna, -2, -10, 10, 11);
      c.restore();
    }
    c.restore();
  }

  function counts() {
    const values = {
      perched: fleet.filter(b => b.state === "perched").length,
      flying: fleet.filter(b => b.state === "flying").length,
      departing: fleet.filter(b => b.state === "departing").length,
    };
    if (import.meta.env.DEV) {
      return {
        ...values, pose(i: number, name: PoseName | null) {
          const b = fleet.find(b => b.id === i && b.state !== "departing");
          if (!b) return;
          b.frozen = name ?? undefined;
          if (!name) return;
          const flight = name === "flight";
          const p = perches[b.to];
          const radius = 64 * scale;
          c.clearRect(b.x - radius, b.y - radius, 2 * radius, 2 * radius);
          if (!flight) { b.x = p.x; b.y = p.y; }
          else if (b.state === "perched") b.y -= 62 * scale;
          b.height = flight ? .88 : 0;
          b.angle = flight ? -.14 : p.angle;
          b.rate = b.probe = b.twitch = b.beat = 0;
          b.pose.fore = name === "open" ? 1 : name === "closed" ? .065 : .55;
          b.pose.hind = flight ? .86 : b.pose.fore;
          b.pose.side = name === "closed" ? 1 : 0;
          b.pose.skew = flight ? .1 : 0;
          return { x: b.x, y: b.y, species: ["monarch", "blue", "swallowtail", "lilac"][b.species] };
        }
      };
    }
    return values;
  }

  return {
    counts, get count() { return fleet.length; },
    resize(w: number, h: number, list: Perch[], glyphMasks: Mask[]) {
      width = w; height = h; perches = list; masks = glyphMasks;
      scale = Math.max(.65, Math.min(1.4, h / 1080));
      const dpr = Math.min(2, devicePixelRatio);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const b of fleet) if (b.to >= list.length) b.to = 0;
    },
    dispose: () => window.removeEventListener("pointermove", move),
    draw(t: number, active: boolean, shifts: number[], reduced: boolean) {
      const dt = Math.min(.05, t - last);
      last = t;
      // Clear just the previous silhouettes, including the longest shadow.
      const radius = 64 * scale;
      for (const b of fleet) c.clearRect(b.x - radius, b.y - radius, 2 * radius, 2 * radius);
      if (reduced) {
        while (fleet.length) pool.push(fleet.pop()!);
        wasActive = false;
        return;
      }
      if (active && !wasActive) {
        for (let i = 0; i < 3; i++) {
          const j = i + Math.floor(random() * (4 - i));
          const swap = species[i]; species[i] = species[j]; species[j] = swap;
        }
      }
      wasActive = active;
      const desired = width < 768 ? 2 : 3;
      if (active && perches.length) {
        for (let id = 0; id < desired && pool.length; id++) {
          let present = false;
          for (const b of fleet) if (b.id === id && b.state !== "departing") present = true;
          if (!present) launch(id, t, shifts);
        }
      }
      for (let i = fleet.length - 1; i >= 0; i--) {
        const b = fleet[i];
        if ((!active || b.id >= desired) && b.state !== "departing") {
          b.frozen = undefined;
          b.fromX = b.x; b.fromY = b.y; b.fromAngle = b.angle;
          b.start = t; b.duration = 1.2; b.state = "departing";
        }
        if (import.meta.env.DEV && b.frozen) {
          paint(b, shifts, b.frozen !== "flight");
          continue;
        }
        const perch = perches[b.to];
        const departing = b.state === "departing";
        const tx = departing ? width + 40 : perch.x + shifts[perch.row];
        const ty = departing ? -40 : perch.y;
        if (b.state === "perched") {
          b.x = tx; b.y = ty; b.angle = perch.angle;
          const flee = Math.hypot(b.x - px, b.y - py) < 140 && t - b.start > 1.5;
          if (flee || t > b.until) fly(b, t, shifts, flee);
        } else {
          const v = travel(b, t, tx, ty, departing ? -.4 : perch.angle, scale);
          if (v >= 1) {
            if (departing) { pool.push(b); fleet.splice(i, 1); continue; }
            b.state = "perched"; b.landed = t; b.until = t + 2 + random() * 3;
          }
        }
        const perched = b.state === "perched";
        animate(b, t, dt, perched);
        paint(b, shifts, perched);
      }
    },
  };
}
