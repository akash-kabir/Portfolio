import { viewport } from "./viewport";

// Work in premultiplied OKLab between the design stops, then give Canvas
// small sRGB intervals so the source hues survive the translucent feather.
const SIZE = 1024;
const profile = [
  [.55, 0x8a80d1, 1], [.64, 0x9a82d0, 1], [.74, 0xd494c0, 1],
  [.84, 0xf3b99d, .9], [.92, 0xf6cf8f, .5], [1, 0xf7f3ee, 0],
];

function linear(byte: number) {
  const v = (byte & 255) / 255;
  return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
}

function lab(hex: number) {
  const r = linear(hex >> 16), g = linear(hex >> 8), b = linear(hex);
  const l = Math.cbrt(.41222147*r + .53633254*g + .05144599*b);
  const m = Math.cbrt(.2119035*r + .68069955*g + .10739696*b);
  const s = Math.cbrt(.08830246*r + .28171884*g + .6299787*b);
  return [
    .21045426*l + .79361779*m - .00407205*s,
    1.9779985*l - 2.42859221*m + .45059371*s,
    .02590404*l + .78277177*m - .80867577*s,
  ];
}

function channel(v: number) {
  return 255 * Math.min(1, Math.max(0, v <= .0031308 ? 12.92*v : 1.055*v**(1/2.4) - .055));
}

function color([L, a, b]: number[], alpha: number) {
  const l = (L + .39633778*a + .21580376*b)**3;
  const m = (L - .10556135*a - .06385417*b)**3;
  const s = (L - .08948418*a - 1.29148555*b)**3;
  const r = channel(4.07674166*l - 3.30771159*m + .23096993*s);
  const g = channel(-1.268438*l + 2.6097574*m - .3413194*s);
  const blue = channel(-.00419609*l - .70341861*m + 1.7076147*s);
  return `rgba(${r},${g},${blue},${alpha})`;
}

const stops = [
  [0, 0x5d74cb], [.24, 0x7b7ed2], [.44, 0x9a82d0], [.62, 0xd494c0],
  [.80, 0xf3b99d], [.92, 0xf8d3a2], [1, 0xfbe3b8],
];

function skyRGB(y: number) {
  const i = stops.findIndex(([t], i) => i > 0 && t >= y);
  const [a, left] = stops[i-1], [b, right] = stops[i];
  return [16, 8, 0].map(shift => {
    const x = (left >> shift) & 255;
    return x + (((right >> shift) & 255) - x) * (y-a)/(b-a);
  });
}

export function skyLuminance(y: number) {
  const [r, g, b] = skyRGB(Math.max(0, Math.min(1, y))).map(v => linear(Math.round(v)));
  return .2126*r + .7152*g + .0722*b;
}

function bakeOrb(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>(".contact-orb")!;
  const ctx = canvas.getContext("2d")!;
  const r = SIZE / 2;
  const paint = ctx.createRadialGradient(r, r, 0, r, r, r);
  paint.addColorStop(0, "#8a80d1");
  for (let i = 1; i < profile.length; i++) {
    const [start, from, a] = profile[i-1], [end, to, b] = profile[i];
    const left = lab(from), right = lab(to);
    for (let j = 0; j <= 20; j++) {
      const t = j / 20;
      const f = b === 0 ? t*t*t*(t*(6*t - 15) + 10) : t;
      const alpha = (1-f)*a + f*b;
      const mixed = alpha ? left.map((v, k) => ((1-f)*a*v + f*b*right[k])/alpha) : right;
      paint.addColorStop(start + (end-start)*t, color(mixed, alpha));
    }
  }
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, SIZE, SIZE);
  // One level of fine monochrome dither, leaving alpha untouched.
  const pixels = ctx.getImageData(0, 0, SIZE, SIZE);
  let seed = 263;
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (!pixels.data[i+3]) continue;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = (seed >>> 31) - ((seed >>> 30) & 1);
    pixels.data[i] += noise;
    pixels.data[i+1] += noise;
    pixels.data[i+2] += noise;
  }
  ctx.putImageData(pixels, 0, 0);
}

// Re-light the local hero sprites once, retaining their fine alpha edges.
function tinted(image: HTMLImageElement) {
  const tile = document.createElement("canvas");
  const w = tile.width = image.naturalWidth, h = tile.height = image.naturalHeight;
  const ctx = tile.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h), p = pixels.data;
  const shades = [[231,180,200], [253,227,214], [255,246,234]];
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i+3]) continue;
    const y = i / (4*w*h);
    const light = Math.min(2, Math.max(0, (p[i] + p[i+1] - 360)/82 + .76 - 1.2*y));
    const k = light >= 1 ? 1 : 0;
    for (let j = 0; j < 3; j++)
      p[i+j] = shades[k][j] + (shades[k+1][j]-shades[k][j]) * (light-k);
  }
  ctx.putImageData(pixels, 0, 0);
  return tile;
}

export async function bakeClouds(root: HTMLElement, height: number) {
  const [bank, puff] = await Promise.all(["/sky-bank.webp", "/cloud.webp"].map(async src => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return tinted(image);
  }));
  const canvas = root.querySelector<HTMLCanvasElement>(".contact-clouds")!;
  const dpr = Math.min(devicePixelRatio, 1.5);
  const w = canvas.width = Math.round(1.3 * viewport.w * dpr);
  const h = canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d")!;
  let seed = 137;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function cloud(x: number, y: number, width: number, height: number, alpha: number) {
    ctx.globalAlpha = alpha;
    ctx.setTransform(random() < .5 ? 1 : -1, 0, 0, 1, x, y);
    ctx.drawImage(puff, -width/2, -height/2, width, height);
  }
  for (let i = 0; i < 6; i++) {
    const width = (.08 + random()*.10) * w;
    cloud((.105 + .158*i + .035*random()) * w, (.08 + random()*.045)*h,
      width, Math.min(.055*h, width*.21), .5);
  }
  // Leave a dip near the low sun. Vary the width and height across the horizon.
  for (let i = 0; i < 20; i++) {
    const x = i/19;
    const y = .83 + .04*Math.sin(12*x) + .095*Math.exp(-((x-.67)**2)/.022) + .045*random();
    const width = (.14 + .15*random()) * Math.max(w, 1.32*h);
    cloud(x*w, y*h, width, Math.min(.23*h, width*(.26 + .15*random())), .52 + .44*random());
  }
  ctx.resetTransform();
  ctx.globalAlpha = 1;
  ctx.drawImage(bank, 0, .32*h, w, .68*h);
}

export function bakeContact(root: HTMLElement, height: number) {
  bakeOrb(root);
  const samples = stops.flatMap(([y], i) => {
    const next = stops[i+1]?.[0] ?? y;
    return [y, (y+next)/2].map(t => `rgb(${skyRGB(t).join(" ")}) ${100*t}%`);
  });
  root.querySelector<HTMLElement>(".contact-sky")!.style.backgroundImage =
    "radial-gradient(circle at 72% 90%, rgba(255,232,180,.85), rgba(255,232,180,0) calc(.38 * var(--long-side)))," +
    `linear-gradient(to bottom in srgb, ${samples.join(",")})`;
  return bakeClouds(root, height);
}
