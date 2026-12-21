/**
 * The 3D stage. One WebGL renderer draws whichever chapters are on screen
 * and copies each result into that chapter's own 2D canvas, so four stages
 * share a single GPU context. Scenes are built the first time they show.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import { buildHero, buildSonance, buildVerixa, buildVyron, type BuildCtx, type Built } from "./builders";

export type StageName = "hero" | "sonance" | "vyron" | "verixa";
/** Written by the scroll code, read here every frame. */
export type StageState = Record<StageName, { p: number; a: number; v: boolean }>;

const NAMES: StageName[] = ["hero", "sonance", "vyron", "verixa"];
const BUILDERS: Record<StageName, (ctx: BuildCtx) => Built> = {
  hero: buildHero,
  sonance: buildSonance,
  vyron: buildVyron,
  verixa: buildVerixa,
};
/** Arrival springs: the hero letters land with a wobble, chapters arrive firmly. */
const SPRING: Record<StageName, { k: number; c: number }> = {
  hero: { k: 34, c: 6.5 },
  sonance: { k: 70, c: 17 },
  vyron: { k: 70, c: 17 },
  verixa: { k: 70, c: 17 },
};

type Slot = {
  name: StageName;
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx2d: CanvasRenderingContext2D;
  camera: THREE.PerspectiveCamera;
  built: Built | null;
  w: number;
  h: number;
  spring: number;
  springV: number;
  tiltX: number;
  tiltY: number;
  spin: number;
  spinV: number;
  dragging: boolean;
  lastX: number;
  dirty: boolean;
};

export function createStage(state: StageState, opts: { mobile: boolean; still: boolean }): { dispose: () => void } {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1); // sizes below are already in device pixels
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;

  // Soft studio softboxes; this is the only fill light.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  pmrem.dispose();

  const ratio = Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.5 : 2);
  const abort = new AbortController();
  const signal = abort.signal;
  const pointer = { x: 0, y: 0 };

  const slots: Slot[] = [];
  for (const name of NAMES) {
    const el = document.querySelector<HTMLElement>(`[data-stage="${name}"]`);
    const canvas = el?.querySelector("canvas");
    const ctx2d = canvas?.getContext("2d");
    if (!el || !canvas || !ctx2d) continue;
    const slot: Slot = {
      name,
      el,
      canvas,
      ctx2d,
      camera: new THREE.PerspectiveCamera(30, 1, 0.5, 60),
      built: null,
      w: 0,
      h: 0,
      spring: opts.still ? 1 : 0,
      springV: 0,
      tiltX: 0,
      tiltY: 0,
      spin: 0,
      spinV: 0,
      dragging: false,
      lastX: 0,
      dirty: true,
    };
    slots.push(slot);
    // Drag to spin. Vertical touch drags still scroll the page (touch-action: pan-y).
    el.addEventListener(
      "pointerdown",
      (e) => {
        slot.dragging = true;
        slot.lastX = e.clientX;
        slot.spinV = 0;
      },
      { signal },
    );
  }

  const measure = () => {
    for (const slot of slots) {
      const w = Math.round(slot.el.clientWidth * ratio);
      const h = Math.round(slot.el.clientHeight * ratio);
      if (w !== slot.w || h !== slot.h) {
        slot.w = w;
        slot.h = h;
        slot.dirty = true;
      }
    }
  };
  const observer = new ResizeObserver(measure);
  slots.forEach((s) => observer.observe(s.el));
  measure();

  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      for (const slot of slots) {
        if (!slot.dragging) continue;
        const dx = e.clientX - slot.lastX;
        slot.lastX = e.clientX;
        slot.spin += dx * 0.01;
        slot.spinV = dx * 0.6;
        slot.dirty = true;
      }
    },
    { signal, passive: true },
  );
  const release = () => {
    for (const slot of slots) slot.dragging = false;
  };
  window.addEventListener("pointerup", release, { signal });
  window.addEventListener("pointercancel", release, { signal });

  let bufW = 0;
  let bufH = 0;
  let last = performance.now();
  let time = 0;
  let frame = 0;

  const draw = (slot: Slot, dt: number) => {
    slot.built ??= BUILDERS[slot.name]({ env, mobile: opts.mobile });
    const built = slot.built;
    const s = state[slot.name];
    const { w, h } = slot;

    // Arrival spring and damped pointer rotation.
    if (opts.still) {
      slot.spring = 1;
    } else {
      const k = SPRING[slot.name];
      slot.springV += (k.k * (s.a - slot.spring) - k.c * slot.springV) * dt;
      slot.spring += slot.springV * dt;
      const ease = 1 - Math.exp(-dt * 4);
      slot.tiltY += (pointer.x * 0.32 - slot.tiltY) * ease;
      slot.tiltX += (pointer.y * 0.1 - slot.tiltX) * ease;
      if (!slot.dragging) {
        slot.spin += slot.spinV * dt;
        slot.spinV *= Math.exp(-dt * 2.4);
      }
    }
    built.root.rotation.y = slot.tiltY + slot.spin;
    built.root.rotation.x = slot.tiltX;
    built.update({ t: time, p: s.p, s: slot.spring });

    // The camera never flies forward: it orbits and dollies around the object.
    const aspect = w / h;
    const camera = slot.camera;
    const o = built.orbit(s.p);
    const fit = built.radius / (Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * Math.min(1, aspect));
    const d = fit * o.dolly;
    camera.aspect = aspect;
    camera.position.set(
      built.target.x + d * Math.sin(o.polar) * Math.sin(o.az),
      built.target.y + d * Math.cos(o.polar),
      built.target.z + d * Math.sin(o.polar) * Math.cos(o.az),
    );
    camera.lookAt(built.target);
    camera.updateProjectionMatrix();

    // Render into the shared buffer, then copy into this stage's canvas.
    if (w > bufW || h > bufH) {
      bufW = Math.max(bufW, w);
      bufH = Math.max(bufH, h);
      renderer.setSize(bufW, bufH, false);
    }
    if (slot.canvas.width !== w || slot.canvas.height !== h) {
      slot.canvas.width = w;
      slot.canvas.height = h;
    }
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(built.scene, camera);
    slot.ctx2d.clearRect(0, 0, w, h);
    slot.ctx2d.drawImage(renderer.domElement, 0, bufH - h, w, h, 0, 0, w, h);
    slot.dirty = false;
    slot.el.setAttribute("data-scene-ready", "");
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (document.hidden) return;
    if (!opts.still) time += dt;
    for (const slot of slots) {
      if (!state[slot.name].v || slot.w < 2 || slot.h < 2) continue;
      // The static layout only redraws when something changed.
      if (opts.still && !slot.dirty) continue;
      draw(slot, dt);
    }
  };
  frame = requestAnimationFrame(tick);

  return {
    dispose: () => {
      cancelAnimationFrame(frame);
      abort.abort();
      observer.disconnect();
      for (const slot of slots) {
        slot.el.removeAttribute("data-scene-ready");
        slot.built?.scene.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          o.geometry.dispose();
          const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        });
      }
      env.dispose();
      renderer.dispose();
    },
  };
}
