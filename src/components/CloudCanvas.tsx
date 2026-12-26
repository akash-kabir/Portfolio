import { gardenQuality } from "../lib/gardenStyle";
import { viewport } from "../lib/viewport";
import gsap from "gsap";
import { finishSky, warmupState } from "../lib/warmup";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  InstancedMesh,
  Object3D,
  Vector2,
  InstancedBufferAttribute,
  PlaneGeometry,
  TextureLoader,
  type Texture,
} from "three";
import { views } from "../lib/views";
import { skyState } from "../lib/skyState";
import plateFragment from "../shaders/skyPlate.frag?raw";
import cloudFragment from "../shaders/cloud.frag?raw";

const FOV = 48,
  originZ = 5,
  halfHeight = Math.tan((FOV * Math.PI) / 360);
const bankDepth = 11.3,
  nearDepth = 13,
  midDepth = 19,
  farDepth = 43;
const plateVertex =
  "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const spriteVertex = `
 attribute vec2 cloudData;
 uniform float time;
 varying vec2 vUv; varying float vOpacity;
 void main(){vUv=uv;vOpacity=cloudData.y;vec4 p=instanceMatrix*vec4(position,1.);
 p.x+=.1*(sin(time*.07+cloudData.x)-sin(cloudData.x));gl_Position=projectionMatrix*modelViewMatrix*p;}`;

function Field({ maps }: { maps: Texture[] }) {
  const { size, camera, gl, setDpr, scene, advance } = useThree(),
    aspect = size.width / size.height;
  const [cloudMap, bankMap, distanceMap] = maps;
  const lastInput = useRef(0);
  const spriteMesh = useRef<InstancedMesh>(null),
    progress = useRef(skyState.progress);
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const cloudUniforms = useMemo(
    () => ({
      cloudMap: { value: cloudMap },
      time: { value: 0 },
      haze: { value: 0 },
    }),
    [cloudMap],
  );
  const plates = useMemo(
    () =>
      [farDepth, bankDepth].map((depth, i) => {
        const h = 2 * depth * halfHeight,
          w = h * aspect;
        return {
          depth,
          w,
          h,
          uniforms: {
            plate: { value: i ? bankMap : distanceMap },
            crop: {
              value: new Vector2(
                Math.min(1, aspect / 1.6),
                Math.min(1, 1.6 / aspect),
              ),
            },
            mobile: { value: size.width < 768 ? 1 : 0 },
            horizon: { value: i },
            haze: { value: 0 },
          },
        };
      }),
    [aspect, size.width, bankMap, distanceMap],
  );
  const sprites = useMemo(() => {
    let seed = 137;
    function rng() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const list = [];
    for (let i = 0; i < 14; i++) {
      const upper = i % 4 === 0,
        depth = upper ? farDepth : [nearDepth, midDepth, farDepth][i % 3];
      const h = 2 * depth * halfHeight,
        w = h * aspect;
      list.push({
        x: (((i * 0.618) % 1) * 2 - 1) * w * 0.68,
        y: (upper ? 0.56 : -0.68 + (i % 3) * 0.12) * h * 0.65,
        depth,
        w: w * (upper ? 0.12 : 0.25),
        h: w * (upper ? 0.044 : 0.09),
        opacity: upper ? 0.22 : 0.45,
      });
    }
    for (let i = 0; i < 48; i++) {
      const depth =
        [bankDepth + 0.35, nearDepth, midDepth, farDepth][i % 4] + rng() * 0.7;
      const h = 2 * depth * halfHeight,
        w = h * aspect,
        x = (0.72 + rng() * 2.6) * w;
      const y = (i % 4 === 0 ? -0.58 + rng() * 0.25 : -0.48 + rng() * 1.02) * h;
      const width = w * (0.09 + rng() * (i % 4 === 0 ? 0.37 : 0.21));
      list.push({
        x,
        y,
        depth,
        w: width * (i % 2 ? 1 : -1),
        h: width * (0.22 + rng() * 0.22),
        opacity: i % 4 === 0 ? 0.86 : 0.22 + rng() * 0.43,
      });
    }
    return list.sort((a, b) => b.depth - a.depth);
  }, [aspect]);
  const geometry = useMemo(() => {
    const geo = new PlaneGeometry(1, 1);
    geo.setAttribute(
      "cloudData",
      new InstancedBufferAttribute(
        Float32Array.from(sprites.flatMap((s, i) => [i * 0.71, s.opacity])),
        2,
      ),
    );
    return geo;
  }, [sprites]);
  useLayoutEffect(() => {
    const mesh = spriteMesh.current!,
      obj = new Object3D();
    sprites.forEach((s, i) => {
      obj.position.set(s.x, s.y, originZ - s.depth);
      obj.scale.set(s.w, s.h, 1);
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return () => geometry.dispose();
  }, [sprites, geometry]);
  useLayoutEffect(() => {
    const sky = gl.domElement.closest<HTMLElement>(".sky")!;
    sky.dataset.world = "ready";
    return () => {
      delete sky.dataset.world;
    };
  }, [gl]);
  useEffect(() => {
    const fine = matchMedia("(hover:hover) and (pointer:fine)");
    const move = (e: PointerEvent) => {
      if (!fine.matches || e.pointerType === "touch") return;
      lastInput.current = performance.now();
      pointer.current.x = (2 * e.clientX) / innerWidth - 1;
      pointer.current.y = 1 - (2 * e.clientY) / viewport.h;
    };
    const reset = () => {
      pointer.current.x = pointer.current.y = 0;
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", reset);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", reset);
      window.removeEventListener("blur", reset);
    };
  }, []);
  useEffect(() => {
    let disposed = false,
      scale = Math.min(devicePixelRatio, 1.5),
      elapsed = 0,
      frames = 0,
      headroom = 0,
      last = -1;
    const setScale = (v: number) => {
      scale = v;
      setDpr(v);
      if (import.meta.env.DEV) document.body.dataset.dpr = v.toFixed(2);
    };
    setScale(scale);
    async function prepare() {
      try {
        try {
          await gl.compileAsync(scene, camera);
        } catch {
          gl.compile(scene, camera);
        }
        if (disposed) return;
        for (const texture of [cloudMap, bankMap, distanceMap])
          gl.initTexture(texture);
        if (!warmupState.revealed) {
          const saved = skyState.progress;
          for (const p of [0, 0.5, 1, saved]) {
            progress.current = p;
            skyState.progress = p;
            advance(gsap.ticker.time, false);
          }
        }
      } finally {
        finishSky();
      }
    }
    void prepare().catch(() => finishSky());
    const tick = (t: number, dt: number) => {
      if (
        disposed || views.paused ||
        document.hidden ||
        (document.body.dataset.covered === "true" && skyState.dive === 0)
      )
        return;
      const active =
        skyState.dive > 0 || Math.abs(progress.current - skyState.progress) > 0.0001 ||
        performance.now() - lastInput.current < 550;
      if (!active && t - last < 1 / 30 - 0.001) return;
      last = t;
      advance(t, false);
      if (import.meta.env.DEV)
        document.body.dataset.draws = String(gl.info.render.calls);
      if (!active) return;
      elapsed += dt;
      frames++;
      if (elapsed >= 1000) {
        const avg = elapsed / frames;
        headroom = avg < 17 ? headroom + elapsed : 0;
        const steps = [0.85, 1, 1.25, 1.5].filter(
          (v) => v <= Math.min(1.5, devicePixelRatio),
        );
        if (avg > 18) {
          const lower = steps.filter((v) => v < scale).pop();
          if (lower) {
            setScale(lower);
            gardenQuality.down();
          }
        } else if (headroom >= 3000) {
          const higher = steps.find((v) => v > scale);
          if (higher) setScale(higher);
          headroom = 0;
        }
        elapsed = frames = 0;
      }
    };
    gsap.ticker.add(tick);
    return () => {
      disposed = true;
      gsap.ticker.remove(tick);
    };
  }, [advance, scene, camera, gl, setDpr, cloudMap, bankMap, distanceMap]);
  useFrame((_, dt) => {
    const frames = Math.min(dt, 0.06) * 60;
    const p = (progress.current +=
      (skyState.progress - progress.current) * (1 - Math.pow(0.92, frames)));
    const m = pointer.current,
      lerp = 1 - Math.pow(0.94, frames);
    m.sx += (m.x - m.sx) * lerp;
    m.sy += (m.y - m.sy) * lerp;
    const widthAtFocus = 2 * originZ * halfHeight * aspect;
    const mouseWorld = 2 * bankDepth * halfHeight * aspect * (32 / 1920);
    camera.position.set(
      p * widthAtFocus * 1.6 - m.sx * mouseWorld,
      p * 0.04 * (2 * bankDepth * halfHeight) - m.sy * mouseWorld * 0.4
        - skyState.dive * 1.1 * 2 * halfHeight * (bankDepth - p * .12 * (farDepth - bankDepth)),
      originZ - p * 0.12 * (farDepth - bankDepth),
    );
    camera.rotation.x = (p * Math.PI) / 60 - skyState.dive * 8 * Math.PI / 180;
    cloudUniforms.time.value += Math.min(dt, 0.06);
    cloudUniforms.haze.value = 0.14 * p;
    plates[0].uniforms.haze.value = 0.14 * p;
    plates[1].uniforms.haze.value = 0.06 * p;
  });
  return (
    <>
      {plates.map(({ depth, w, h, uniforms }, i) => (
        <mesh
          key={i}
          renderOrder={i ? 2 : 0}
          scale={[w * 5, h * 2, 1]}
          position={[0, 0, originZ - depth]}
        >
          <planeGeometry />
          <shaderMaterial
            uniforms={uniforms}
            vertexShader={plateVertex}
            fragmentShader={plateFragment}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
      <instancedMesh
        ref={spriteMesh}
        args={[geometry, undefined, sprites.length]}
        renderOrder={1}
      >
        <shaderMaterial
          uniforms={cloudUniforms}
          vertexShader={spriteVertex}
          fragmentShader={cloudFragment}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
    </>
  );
}
export async function loadCloudCanvas() {
  const loader = new TextureLoader();
  const maps = await Promise.all(
    ["/cloud.webp", "/sky-bank.webp", "/sky-distance.webp"].map(src => loader.loadAsync(src)),
  );
  return function CloudCanvas() {
    return <SkyCanvas maps={maps} />;
  };
}

function SkyCanvas({ maps }: { maps: Texture[] }) {
  return (
    <Canvas
      gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
      dpr={Math.min(devicePixelRatio, 1.5)}
      frameloop="never"
      camera={{ position: [0, 0, 5], fov: 48 }}
    >
      <Field maps={maps} />
    </Canvas>
  );
}
