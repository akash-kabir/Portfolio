import {
  LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Points,
  Scene, ShaderMaterial, SRGBColorSpace, Texture, Vector2, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { gardenQuality } from "./gardenStyle";

const CURVE_POW = 1.8;
const BEND_DIR = 1;

function topShift(s: number, cardWidth: number, vw: number) {
  const MAX_SHIFT_PX = Math.max(14, Math.min(.055 * cardWidth, 64 * vw / 1920));
  return s === 0 ? 0 : -s * MAX_SHIFT_PX * BEND_DIR;
}

const vertexShader = `
  uniform float uShift, uCurvePow;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    float t = 1.0 - uv.y;
    float g = pow(clamp(1.0 - t, 0.0, 1.0), uCurvePow);
    // Apply CSS pixels after the unit plane has been scaled to the card.
    vec4 point = modelViewMatrix * vec4(position, 1.0);
    point.x += uShift * g;
    gl_Position = projectionMatrix * point;
  }
`;

const fragmentShader = `
  uniform sampler2D uCover;
  uniform vec2 uParallax;
  const float PARALLAX_AMP = 0.03;
  uniform float uImageAspect, uCardAspect, uZoom, uOpacity, uDim;
  varying vec2 vUv;
  void main() {
    vec2 fit = min(vec2(1.0), vec2(uCardAspect/uImageAspect, uImageAspect/uCardAspect));
    vec2 coord = .5 + (vUv - .5) * fit / uZoom;
    float margin = (uZoom - 1.0) / (2.0 * uZoom);
    coord += clamp(-uParallax * PARALLAX_AMP, -margin, margin);
    gl_FragColor = texture2D(uCover, coord);
    gl_FragColor.a *= uOpacity;
    #include <colorspace_fragment>
    // Dim toward the paper in display space without exposing the peeling title.
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(247.0 / 255.0), uDim);
    #include <premultiplied_alpha_fragment>
  }
`;

type Sheet = {
  image: HTMLImageElement;
  x: number; y: number; w: number; h: number;
  s: number; zoom: number; opacity: number; dim: number;
  px: number; py: number;
};

let bendChecked = false;
function assertBend(renderer: WebGLRenderer, geometry: PlaneGeometry, card: Sheet, vw: number) {
  if (bendChecked) return;
  bendChecked = true;
  // Run the real vertex shader at s=1 without disturbing the live springs.
  // Put each endpoint's pass/fail result in its own pixel on a 2 x 33 target.
  const { w, h } = card;
  const shift = topShift(1, w, vw);
  const target = new WebGLRenderTarget(2, 33, { depthBuffer: false });
  const material = new ShaderMaterial({
    uniforms: {
      uShift: { value: shift }, uCurvePow: { value: CURVE_POW }, uSize: { value: [w, h] },
    },
    vertexShader: `
      #define main bendVertex
      ${vertexShader}
      #undef main
      uniform vec2 uSize;
      varying float passed;
      void main() {
        bendVertex();
        vec2 delta = (gl_Position.xy * 0.5 - position.xy) * uSize;
        float expected = uShift * pow(uv.y, 1.8);
        if (uv.y == 0.5) expected = uShift * 0.28717459;
        passed = abs(delta.x - expected) < 0.001 && abs(delta.y) < 0.001 ? 1.0 : 0.0;
        gl_Position = vec4(uv.x - 0.5, (uv.y * 2.0 - 1.0) * 32.0/33.0, 0.0, 1.0);
        gl_PointSize = 1.0;
      }
    `,
    fragmentShader: `varying float passed;
      void main() { gl_FragColor = vec4(passed, 0.0, 0.0, 1.0); }`,
  });
  const points = new Points(geometry, material);
  points.scale.set(w, h, 1);
  const camera = new OrthographicCamera(-w/2, w/2, h/2, -h/2, .1, 10);
  camera.position.z = 1;
  const pixels = new Uint8Array(2 * 33 * 4);
  const previous = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(target);
    renderer.render(points, camera);
    renderer.readRenderTargetPixels(target, 0, 0, 2, 33, pixels);
    const pass = shift < 0 && pixels.every((v, i) => i % 4 !== 0 || v === 255);
    if (pass) console.info("Work bend passed: both endpoints of all 33 rows aligned");
    else console.assert(false, "Work bend failed: unexpected vertex displacement");
  } finally {
    renderer.setRenderTarget(previous);
    material.dispose();
    target.dispose();
  }
}

async function cover(image: HTMLImageElement) {
  image.loading = "eager";
  await image.decode();
  const { naturalWidth: w, naturalHeight: h } = image;
  const ratio = 2048 / Math.max(w, h);
  let source: HTMLImageElement | HTMLCanvasElement = image;
  if (ratio < 1) {
    source = document.createElement("canvas");
    source.width = Math.max(1, Math.round(w * ratio));
    source.height = Math.max(1, Math.round(h * ratio));
    source.getContext("2d")!.drawImage(image, 0, 0, source.width, source.height);
  }
  const texture = new Texture(source);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function workGL(cards: Sheet[], onLost: () => void) {
  const canvas = document.querySelector<HTMLCanvasElement>("#work-gl")!;
  const options = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" } as const;
  const context = canvas.getContext("webgl2", options) as WebGL2RenderingContext | null;
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context, ...options });
  let shaderFailed = false;
  renderer.debug.onShaderError = () => { shaderFailed = true; };
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, .1, 10);
  camera.position.z = 1;
  const geometry = new PlaneGeometry(1, 1, 1, 32);
  // Identical sources share one compiled program across all cards.
  const planes = cards.map(() => {
    const material = new ShaderMaterial({
      vertexShader, fragmentShader,
      transparent: true, premultipliedAlpha: true, depthWrite: false,
      uniforms: {
        uCover: { value: null }, uImageAspect: { value: 1 }, uCardAspect: { value: 1 },
        uShift: { value: 0 }, uCurvePow: { value: CURVE_POW },
        uOpacity: { value: 1 }, uDim: { value: 0 }, uZoom: { value: 1 },
        uParallax: { value: new Vector2() },
      },
    });
    const plane = new Mesh(geometry, material);
    plane.frustumCulled = false;
    scene.add(plane);
    return plane;
  });
  let width = 0, height = 0, density = 0;
  let ready = false, disposed = false, generation = 0;
  let textures: Texture[] = [];

  function resize(w: number, h: number, dpr: number) {
    const next = Math.min(dpr, Math.max(1, 1.5 - .125 * gardenQuality.level));
    if (w === width && h === height && next === density) return false;
    width = w; height = h; density = next;
    renderer.setDrawingBufferSize(w, h, density);
    camera.right = w;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
    return true;
  }

  async function prime() {
    const id = ++generation;
    shaderFailed = false;
    if (!textures.length) {
      const loaded = await Promise.all(cards.map(card => cover(card.image)));
      if (disposed || id !== generation) {
        loaded.forEach(t => t.dispose());
        return;
      }
      textures = loaded;
    }
    for (let i = 0; i < planes.length; i++) {
      const plane = planes[i], uniforms = plane.material.uniforms;
      const image = cards[i].image;
      textures[i].needsUpdate = true;
      renderer.initTexture(textures[i]);
      uniforms.uCover.value = textures[i];
      uniforms.uImageAspect.value = image.naturalWidth / image.naturalHeight;
      plane.visible = true;
      plane.position.set(1, -1, 0);
      plane.scale.set(2, 2, 1);
    }
    await renderer.compileAsync(scene, camera);
    if (disposed || id !== generation || context!.isContextLost()) return;
    renderer.render(scene, camera);
    renderer.clear();
    ready = !shaderFailed;
    if (import.meta.env.DEV && ready) assertBend(renderer, geometry, cards[0], width);
  }

  function lost(event: Event) {
    event.preventDefault();
    generation++;
    ready = false;
    canvas.style.visibility = "hidden";
    onLost();
  }
  function restore() {
    void prime().catch(() => { ready = false; });
  }
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restore);

  function draw() {
    for (let i = 0; i < planes.length; i++) {
      const plane = planes[i], c = cards[i];
      const shift = topShift(c.s, c.w, width);
      plane.visible = c.x + Math.min(0, shift) < width && c.x + c.w + Math.max(0, shift) > 0 &&
        c.y < height && c.y + c.h > 0 && c.opacity > 0;
      // The model uses a top-left origin. Convert y only at the camera boundary.
      plane.position.set(c.x + c.w / 2, -c.y - c.h / 2, 0);
      plane.scale.set(c.w, c.h, 1);
      const u = plane.material.uniforms;
      u.uShift.value = shift;
      u.uCardAspect.value = c.w / c.h;
      u.uZoom.value = c.zoom;
      // UV sampling moves the visible image inversely. V already runs
      // opposite screen Y, so invert only X for the negative shader offset.
      u.uParallax.value.set(-c.px, c.py);
      u.uOpacity.value = c.opacity;
      u.uDim.value = c.dim;
    }
    renderer.render(scene, camera);
  }

  function dispose() {
    disposed = true;
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("webglcontextrestored", restore);
    for (const plane of planes) plane.material.dispose();
    for (const texture of textures) texture.dispose();
    geometry.dispose();
    renderer.dispose();
    canvas.style.visibility = "hidden";
  }
  return {
    prime, resize, draw, dispose, canvas, planes,
    get ready() { return ready; },
    get calls() { return renderer.info.render.calls; },
  };
}
