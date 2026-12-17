// All geometry is in CSS pixels at a nominal 42px wingspan. (0,0) is the hinge.
type Brush = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const resolution = 5;
const wingX = -2, wingY = -20, wingW = 26, wingH = 40;
const fore = "M0 0C3 -6 13 -17 20 -16.5C23 -15 20 -7 18 -3Q17 0 13 1L5 2Z";
const hind = "M0 0Q12 -5 17 -2Q19 2 16 5C16 8 13 10 11 10Q6 14 3 8Z";
const tails = "M0 0Q11 -4 17 -2Q19 2 16 5Q16 8 13 8L12 14Q11 16 10.6 9.5L8.7 10.5L7 17Q6 17 6.6 10.5Q4 12 2 7Z";

export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surface(w: number, h: number, x: number, y: number, density = resolution) {
  const canvas = document.createElement("canvas");
  canvas.width = w * density;
  canvas.height = h * density;
  const c = canvas.getContext("2d")!;
  c.setTransform(density, 0, 0, density, -x * density, -y * density);
  c.lineJoin = c.lineCap = "round";
  return c;
}

function dot(c: Brush, x: number, y: number, r: number, color: string, ry = r) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, tau);
  c.fill();
}

function stroke(c: Brush, path: string, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(new Path2D(path));
}

const fields = [
  ["#9d391a", "#f77817", "#ffbd45", "#191621"],
  ["#253086", "#278bfa", "#ad8aff", "#272455"],
  ["#88702c", "#ffdf76", "#fff1ae", "#231f26"],
  ["#873974", "#df89c1", "#efd0fc", "#5e2f61"],
];
const undersides = [
  ["#aa5939", "#eb9e49", "#ffdf86", "#47302c"],
  ["#998777", "#cdbfa9", "#ece2cd", "#736861"],
  ["#ad8b55", "#f2d682", "#fff5c2", "#54403a"],
  ["#b47e99", "#efb8cf", "#ffe6dc", "#95647e"],
];

// Sample the curved outer margins for the scales, fringe and bands of spots.
function margin(front: boolean, u: number) {
  if (front) return { x: 20.7 - 5.9 * u * u, y: -15 + 15.2 * u, a: .1 + 1.05 * u };
  const a = -.1 + 2.21 * u;
  return { x: 9 + 8.55 * Math.cos(a), y: 1 + 9.35 * Math.sin(a), a };
}

function markings(c: Brush, species: number, front: boolean, underside: boolean, edge: string) {
  if (species === 0 && front) {
    c.fillStyle = edge;
    c.fill(new Path2D("M8 -13Q15 -10 17 -4L23 -3V-20H8Z"));
    for (const [x, y, r] of [[13.4, -12, .85], [15.5, -11.5, .67], [16.5, -9.6, .92], [17, -7.5, .53]])
      dot(c, x, y, r, "#fff1ca", r * .72);
  }
  if (species === 2) {
    c.fillStyle = edge;
    c.fill(new Path2D(front ?
      "M4 -7L9 -3L6 -10 M8 -11Q13 -6 13 -3L11 -14 M13 -15L17 -8L16 -17 M17 -17L20 -11L22 -17Z" :
      "M3 -2L7 5L6 -3 M8 -4L10 4L11 -4 M13 -4L14 2L15 -4Z"));
    if (!front) {
      stroke(c, "M3 7Q10 13 17 3", "#241f2c", 3.8);
      for (let i = 0; i < 6; i++) dot(c, 5 + i * 2, 8.5 - Math.pow(i - 2, 2) * .42, .86, "#52bde7", .58);
      for (const x of [7, 11.6]) {
        dot(c, x, 9, 1.42, "#281327");
        dot(c, x, 9, 1.07, "#ff792b");
        dot(c, x - .17, 8.8, .47, "#28314d");
      }
    }
  }
  if (species === 3 && underside) {
    for (let i = 0; i < 7; i++) {
      c.save();
      c.translate(i * 2.7, front ? -i * 1.7 : 0);
      stroke(c, "M0 -5Q3 -3 1 0T1 5Q3 7 1 11", "#9251798a", .36);
      stroke(c, "M.6 -5Q3.6 -3 1.6 0T1.6 5Q3.6 7 1.6 11", "#fff4dfb0", .33);
      c.restore();
    }
  }
  for (let i = 0; i < 10; i++) {
    const { x, y, a } = margin(front, (i + .5) / 10);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    if (species === 0) {
      dot(c, -.75, 0, .31, "#fffef5");
      dot(c, -1.64, .46, .39, "#fff8e3");
    } else if (species === 1 && underside) {
      if (i % 2 === 0) {
        dot(c, -4, 0, 1.06, "#fff7e6");
        dot(c, -4, 0, .67, "#413234");
      }
      stroke(c, "M-1.1 -.65Q-2.3 0 -1.1 .65", "#df701e", .83);
      dot(c, -.81, 0, .3, "#453335");
    } else if (species === 3) {
      dot(c, -1.45, 0, i % 2 ? .42 : .73, "#fff1cb", .46);
      if (i % 3 === 0) dot(c, -3.45, .12, .46, "#fff7dc");
    }
    c.restore();
  }
  if (species === 1 && underside) {
    dot(c, 8, front ? -5 : 3, 1.22, "#fff4db");
    dot(c, 8, front ? -5 : 3, .83, "#413434");
  }
}

function wing(species: number, front: boolean, underside: boolean) {
  const c = surface(wingW, wingH, wingX, wingY);
  const noise = seeded(1877 + 43 * species + (front ? 1 : 0));
  const [root, field, tip, edge] = (underside ? undersides : fields)[species];
  const shape = new Path2D(front ? fore : species === 2 ? tails : hind);
  c.save();
  c.clip(shape);
  const gradient = c.createLinearGradient(0, 1, 19, front ? -11 : 6);
  gradient.addColorStop(0, root);
  gradient.addColorStop(.48, field);
  gradient.addColorStop(1, tip);
  c.fillStyle = gradient;
  c.fill(shape);
  c.strokeStyle = edge;
  c.lineWidth = [4.7, 1.45, 3.1, 3.5][species];
  c.stroke(shape);
  const veinColor = species === 0 ? edge : edge + "a8";
  stroke(c, front ? "M0 0Q7 -8 14 -11L18 -15 M2 0Q10 -4 12 -8L13 -11" :
    "M0 0Q9 1 14 6 M0 0Q8 4 8 11", veinColor, species === 0 ? .68 : .39);
  for (let i = 0; i < 7; i++) {
    const { x, y } = margin(front, .1 + .88 * i / 6);
    const a = i / 6;
    stroke(c, front ? `M1 0Q${9 + a * 2} ${-8 + a * 8} ${x} ${y}` :
      `M1 0Q${9 - 6 * a} ${a * 4} ${x} ${y}`, veinColor, species === 0 ? .52 : .29);
  }
  markings(c, species, front, underside, edge);
  for (let i = 0; i < 750; i++) {
    c.fillStyle = noise() < .48 ? "#fffce12a" : "#170c2726";
    c.fillRect(noise() * 22, noise() * 20 + (front ? -17 : -4), .2, .33);
  }
  stroke(c, front ? "M1 -1Q11 -14 20 -16" : "M3 .5Q13 -3 17 -1", "#fffced94", .46);
  stroke(c, front ? "M4 1Q16 2 18 -3" : "M3 7Q10 16 17 4", "#21192966", .95);
  c.globalCompositeOperation = "destination-out";
  c.strokeStyle = "rgba(0,0,0,.29)";
  for (const width of [1.34, .85, .42]) { c.lineWidth = width; c.stroke(shape); }
  c.restore();

  const simple = surface(wingW, wingH, wingX, wingY);
  simple.drawImage(c.canvas, wingX, wingY, wingW, wingH);
  for (let i = 0; i < 50; i++) {
    const { x, y, a } = margin(front, i / 50);
    const length = .35 + .45 * noise();
    stroke(c, `M${x} ${y}l${length * Math.cos(a)} ${length * Math.sin(a)}`, "#fffde5c9", .18);
  }
  return { fine: c.canvas, simple: simple.canvas };
}

function anatomy() {
  const body = surface(8, 20, -4, -7);
  const fuzz = seeded(198);
  for (let i = 0; i < 8; i++) {
    const r = 1.45 - i * .105;
    dot(body, 0, 2 + i * 1.12, r, "#322731", 1.47);
    dot(body, -.18, 2.4 + i * 1.12, r * .83, "#92745a", .18);
  }
  dot(body, 0, -.2, 1.85, "#302432", 3.24);
  for (let i = 0; i < 100; i++) {
    const x = fuzz() * 3.4 - 1.7, y = fuzz() * 4.5 - 2.5;
    stroke(body, `M${x} ${y}l${x * .3} .8`, x + y < 0 ? "#e7c78f77" : "#281820ad", .18);
  }
  dot(body, 0, -4, 1.53, "#281d2b");
  for (const side of [-1, 1]) {
    dot(body, side * 1.13, -4, .66, "#171225", .97);
    dot(body, side * 1.13 - .18, -4.3, .24, "#f3e7b4");
  }
  const antenna = surface(10, 11, -2, -10);
  stroke(antenna, "M0 0Q1 -6 5 -8", "#30212b", .44);
  dot(antenna, 5, -8, .53, "#261623", .78);
  const legs = surface(18, 16, -9, -2);
  for (let i = 0; i < 3; i++)for (const side of [-1, 1]) {
    const x = side * (3.1 + i * 1.63);
    stroke(legs, `M0 ${i * 1.6}L${x * .77} ${4 - i}L${x} 11.8l${side} .2`, "#302028", .44);
  }
  const probe = surface(14, 21, -11, -6);
  stroke(probe, "M0 -4C-10 -7 -10 10 -5 11.5Q-2 12 -3 10Q-4 9 -4.8 10.2", "#593235", .47);
  return { body: body.canvas, antenna: antenna.canvas, legs: legs.canvas, probe: probe.canvas };
}

// A small weighted kernel is baked into the silhouette just once.
function shadow() {
  const stamp = surface(56, 48, -28, -22, 2);
  stamp.fillStyle = "#45312c";
  const outline = new Path2D(fore + " " + hind);
  for (let i = 0; i < 2; i++) { stamp.fill(outline); stamp.scale(-1, 1); }
  const soft = surface(56, 48, -28, -22, 2);
  for (let y = -4; y <= 4; y++)for (let x = -4; x <= 4; x++) {
    soft.globalAlpha = .057 * Math.exp(-(x * x + y * y) / 8);
    soft.drawImage(stamp.canvas, x - 28, y - 22, 56, 48);
  }
  return soft.canvas;
}

export function bakeButterflies() {
  const wings = fields.map((_, i) => ({
    fore: wing(i, true, false), hind: wing(i, false, false),
    underFore: wing(i, true, true), underHind: wing(i, false, true),
  }));
  return { wings, shadow: shadow(), ...anatomy() };
}

export type Artwork = ReturnType<typeof bakeButterflies>;
export type WingPose = { fore: number; hind: number; side: number; skew: number };
export function drawWings(c: Brush, species: Artwork["wings"][number], pose: WingPose, fine: boolean, alpha: number) {
  const { fore, hind, side, skew } = pose;
  const key = fine ? "fine" : "simple";
  if (side < 1) {
    c.globalAlpha = alpha * (1 - side);
    // Mirror the same sample on both sides of the thorax.
    for (let sign = -1; sign <= 1; sign += 2) {
      c.save();
      c.transform(sign * hind, skew, 0, 1, 0, 0);
      c.rotate(skew * .45);
      c.drawImage(species.hind[key], wingX, wingY, wingW, wingH);
      c.restore();
      c.save();
      c.transform(sign * fore, skew * .8, 0, 1, 0, 0);
      c.rotate(skew * .32);
      c.drawImage(species.fore[key], wingX, wingY, wingW, wingH);
      c.restore();
    }
  }
  if (side > 0) {
    c.globalAlpha = alpha * side;
    c.save();
    // A slow change in hinge angle still shows while the underside is opaque.
    c.scale(.76 + .45 * Math.min(.18, fore), 1);
    c.rotate(-.71 + .68 * Math.min(.18, hind));
    c.drawImage(species.underHind[key], wingX, wingY, wingW, wingH);
    c.rotate(.43);
    c.drawImage(species.underFore[key], wingX, wingY, wingW, wingH);
    c.restore();
  }
  c.globalAlpha = 1;
}
