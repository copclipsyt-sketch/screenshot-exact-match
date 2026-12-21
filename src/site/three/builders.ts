/**
 * One procedural hero object per chapter. No external models: everything is
 * built from primitives, lathes and extruded outlines, with tactile
 * materials only (chrome, brushed metal, matte clay, rubber).
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

/** What every chapter receives each frame. */
export type Frame = {
  /** Seconds since start (0 in the static layout). */
  t: number;
  /** Scroll progress through the chapter, 0..1. */
  p: number;
  /** Arrival spring, 0 = not arrived, 1 = settled (may overshoot slightly). */
  s: number;
};

export type Orbit = { az: number; polar: number; dolly: number };

export type Built = {
  scene: THREE.Scene;
  /** Rotated by the pointer and by dragging. */
  root: THREE.Group;
  /** Point the camera orbits, and the radius it must keep in frame. */
  target: THREE.Vector3;
  radius: number;
  orbit: (p: number) => Orbit;
  update: (f: Frame) => void;
};

export type BuildCtx = { env: THREE.Texture; mobile: boolean };

const C = {
  ink: 0x141412,
  cream: 0xfff4ec,
  vinyl: 0xe8480c,
  red: 0xe11d2e,
  steel: 0xcfcfca,
  verixaOrange: 0xff7a1a,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Scene with studio light: environment reflections, one key light, a shadow-catching floor. */
function studio(ctx: BuildCtx, floorShadow: number): { scene: THREE.Scene; root: THREE.Group } {
  const scene = new THREE.Scene();
  scene.environment = ctx.env;
  scene.environmentIntensity = 0.95;

  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-3.5, 7, 4.5);
  key.castShadow = true;
  const size = ctx.mobile ? 512 : 1024;
  key.shadow.mapSize.set(size, size);
  key.shadow.camera.left = -5;
  key.shadow.camera.right = 5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 24;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  if (floorShadow > 0) {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.ShadowMaterial({ opacity: floorShadow }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
  }

  const root = new THREE.Group();
  scene.add(root);
  return { scene, root };
}

function shadows(obj: THREE.Object3D) {
  obj.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number, n: number): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    out.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return out;
}

/** Turns a centre line into a heavy letter outline of the given stroke width. */
function strokeShape(pts: THREE.Vector2[], width: number): THREE.Shape {
  const left: THREE.Vector2[] = [];
  const right: THREE.Vector2[] = [];
  const half = width / 2;
  pts.forEach((p, i) => {
    const a = pts[Math.max(i - 1, 0)] ?? p;
    const b = pts[Math.min(i + 1, pts.length - 1)] ?? p;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    left.push(new THREE.Vector2(p.x + nx * half, p.y + ny * half));
    right.unshift(new THREE.Vector2(p.x - nx * half, p.y - ny * half));
  });
  return new THREE.Shape([...left, ...right]);
}

function letterJ(detail: number): THREE.Shape {
  const stem = [new THREE.Vector2(0.35, 1.2), new THREE.Vector2(0.35, 0.4), new THREE.Vector2(0.35, -0.45)];
  const hook = arc(-0.25, -0.45, 0.6, 0, -Math.PI, detail).slice(1);
  return strokeShape([...stem, ...hook, new THREE.Vector2(-0.85, -0.2)], 0.62);
}

function letterS(detail: number): THREE.Shape {
  const r = 0.56;
  const top = arc(0, r, r, THREE.MathUtils.degToRad(20), THREE.MathUtils.degToRad(270), detail);
  const bottom = arc(0, -r, r, THREE.MathUtils.degToRad(90), THREE.MathUtils.degToRad(-160), detail).slice(1);
  return strokeShape([...top, ...bottom], 0.5);
}

function extrude(shape: THREE.Shape, depth: number, bevel: number): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 1,
  });
  geo.center();
  // Smooth the curved sides, keep the face and bevel edges hard.
  return toCreasedNormals(geo, THREE.MathUtils.degToRad(14));
}

function halfHeight(geo: THREE.BufferGeometry): number {
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  return box ? (box.max.y - box.min.y) / 2 : 1;
}

/* ------------------------------------------------------------------ */
/* Hero: a heavy chrome J and S resting on paper, slowly settling.     */
/* ------------------------------------------------------------------ */
export function buildHero(ctx: BuildCtx): Built {
  const { scene, root } = studio(ctx, 0.34);
  const detail = ctx.mobile ? 28 : 56;
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.07 });

  const jGeo = extrude(letterJ(detail), 0.72, 0.05);
  const sGeo = extrude(letterS(detail), 0.72, 0.05);
  const j = new THREE.Mesh(jGeo, chrome);
  const s = new THREE.Mesh(sGeo, chrome);
  const jRest = halfHeight(jGeo) + 0.02;
  const sRest = halfHeight(sGeo) + 0.02;
  j.position.set(-0.92, jRest, 0);
  s.position.set(0.86, sRest, 0.1);
  j.rotation.y = 0.28;
  s.rotation.y = -0.22;
  root.add(j, s);
  shadows(root);

  return {
    scene,
    root,
    target: new THREE.Vector3(0, 1.3, 0),
    radius: 2.5,
    orbit: (p) => ({ az: lerp(-0.4, 0.55, p), polar: lerp(1.3, 1.02, p), dolly: lerp(1, 0.86, p) }),
    update: ({ t, s: spring }) => {
      const fall = 1 - spring; // 1 = high above the paper, 0 = resting
      j.position.y = Math.max(jRest, jRest + fall * 3.2);
      s.position.y = Math.max(sRest, sRest + fall * 4.4);
      // The letters rock as they land, then keep a barely visible sway.
      j.rotation.z = fall * -0.5 + Math.sin(t * 0.35) * 0.012;
      s.rotation.z = 0.1 + fall * 0.9 + Math.sin(t * 0.3 + 1.4) * 0.014;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Sonance: an orange vinyl record on a platter, with an app tile.     */
/* ------------------------------------------------------------------ */
export function buildSonance(ctx: BuildCtx): Built {
  const { scene, root } = studio(ctx, 0.3);
  const seg = ctx.mobile ? 48 : 96;

  const platter = new THREE.Mesh(
    new THREE.CylinderGeometry(1.78, 1.88, 0.3, seg),
    new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.92, metalness: 0 }), // rubber
  );
  platter.position.y = 0.15;

  // The record is a lathe: its profile carries real grooves, not a texture.
  const grooves = ctx.mobile ? 20 : 42;
  const profile: THREE.Vector2[] = [new THREE.Vector2(0.04, 0), new THREE.Vector2(0.04, 0.07), new THREE.Vector2(0.6, 0.07)];
  for (let i = 0; i <= grooves; i++) {
    profile.push(new THREE.Vector2(0.64 + (i / grooves) * 0.9, i % 2 === 0 ? 0.07 : 0.085));
  }
  profile.push(new THREE.Vector2(1.62, 0.07), new THREE.Vector2(1.64, 0.035), new THREE.Vector2(1.62, 0));
  const record = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.LatheGeometry(profile, seg),
    new THREE.MeshStandardMaterial({ color: C.vinyl, roughness: 0.46, metalness: 0 }),
  );
  const cream = new THREE.MeshStandardMaterial({ color: C.cream, roughness: 0.75, metalness: 0 });
  const inkMat = new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.7, metalness: 0 });
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.02, seg), cream);
  label.position.y = 0.082;
  // Print on the label, so the spin reads.
  [0.36, 0.28, 0.2].forEach((r, i) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.34 - i * 0.08, 0.006, 0.035), inkMat);
    bar.position.set(0, 0.094, r);
    record.add(bar);
  });
  const spindle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.2, 24),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.1 }),
  );
  spindle.position.y = 0.12;
  record.add(disc, label, spindle);
  record.position.y = 0.3;

  // Rounded-square app tile leaning against the platter.
  const tile = new THREE.Group();
  tile.add(new THREE.Mesh(new RoundedBoxGeometry(1.15, 1.15, 0.26, 5, 0.2), cream));
  const glyph = new THREE.Mesh(
    extrude(letterS(ctx.mobile ? 16 : 28), 0.05, 0.01),
    new THREE.MeshStandardMaterial({ color: C.vinyl, roughness: 0.5, metalness: 0 }),
  );
  glyph.scale.setScalar(0.3);
  glyph.position.z = 0.15;
  tile.add(glyph);
  tile.position.set(1.95, 0.6, 1.05);
  tile.rotation.set(-0.3, -0.55, 0, "YXZ");

  root.add(platter, record, tile);
  shadows(root);

  return {
    scene,
    root,
    target: new THREE.Vector3(0.35, 0.4, 0.2),
    radius: 2.75,
    orbit: (p) => ({ az: lerp(0.55, -0.5, p), polar: lerp(1.02, 0.66, p), dolly: lerp(1.04, 0.84, p) }),
    update: ({ t, s }) => {
      root.position.y = Math.max(0, (1 - s) * 2.4);
      root.rotation.z = (1 - s) * 0.25;
      record.rotation.y = -t * 1.5;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Vyron: a matte-black faceted core in a steel frame, laser-scanned.  */
/* ------------------------------------------------------------------ */
export function buildVyron(ctx: BuildCtx): Built {
  const { scene, root } = studio(ctx, 0);
  const centreY = 1.7;

  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.05, 0),
    new THREE.MeshStandardMaterial({ color: 0x191919, roughness: 0.58, metalness: 0.15, flatShading: true }),
  );
  core.position.y = centreY;

  // The laser is a thin slice of a slightly larger red shell: a crisp line
  // that follows every facet, with no glow.
  const lower = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const upper = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const laser = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.062, 0),
    new THREE.MeshBasicMaterial({ color: C.red, clippingPlanes: [lower, upper] }),
  );
  core.add(laser);

  // Thin steel frame: the twelve edges of a cube.
  const steel = new THREE.MeshStandardMaterial({ color: 0xc4c7c9, metalness: 1, roughness: 0.32 });
  const frame = new THREE.Group();
  const h = 1.5;
  const t = 0.036;
  const edge = (w: number, hgt: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), steel);
    m.position.set(x, y, z);
    frame.add(m);
  };
  for (const a of [-h, h]) {
    for (const b of [-h, h]) {
      edge(2 * h + t, t, t, 0, a, b);
      edge(t, 2 * h + t, t, a, 0, b);
      edge(t, t, 2 * h + t, a, b, 0);
    }
  }
  frame.position.y = centreY;

  // The scanner carriage: a red square that rides the frame with the laser.
  const carriage = new THREE.Group();
  const redMat = new THREE.MeshBasicMaterial({ color: C.red });
  for (const a of [-h, h]) {
    const x = new THREE.Mesh(new THREE.BoxGeometry(2 * h, 0.014, 0.014), redMat);
    x.position.z = a;
    const z = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 2 * h), redMat);
    z.position.x = a;
    carriage.add(x, z);
  }

  root.add(core, frame, carriage);

  return {
    scene,
    root,
    target: new THREE.Vector3(0, centreY, 0),
    radius: 2.75,
    orbit: (p) => ({ az: lerp(-0.7, 0.6, p), polar: lerp(1.38, 1.12, p), dolly: lerp(1.05, 0.86, p) }),
    update: ({ t: time, s }) => {
      root.position.y = (1 - Math.min(s, 1)) * -1.2;
      root.scale.setScalar(lerp(0.7, 1, clamp01(s)));
      core.rotation.set(time * 0.17, time * 0.25, 0);
      const scan = Math.sin(time * 0.9 + 0.4) * 0.95;
      const worldY = (centreY + scan) * root.scale.y + root.position.y;
      const thickness = 0.014;
      lower.constant = -(worldY - thickness);
      upper.constant = worldY + thickness;
      carriage.position.y = centreY + scan;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Verixa: a brushed-metal staircase; each step lights orange in turn. */
/* ------------------------------------------------------------------ */
function brushedTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = "#8c8c8c";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      const v = 105 + Math.floor(Math.random() * 100);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(Math.random() * 128, Math.random() * 128, 30 + Math.random() * 90, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function buildVerixa(ctx: BuildCtx): Built {
  const { scene, root } = studio(ctx, 0.32);
  const brushed = brushedTexture();
  const steelColor = new THREE.Color(C.steel);
  const orange = new THREE.Color(C.verixaOrange);
  const count = 5;
  const steps = Array.from({ length: count }, (_, i) => {
    const height = 0.46 * (i + 1);
    const mat = new THREE.MeshStandardMaterial({
      color: C.steel,
      metalness: 0.95,
      roughness: 0.6,
      roughnessMap: brushed,
    });
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(0.8, height, 1.5, 2, 0.03), mat);
    mesh.position.x = (i - (count - 1) / 2) * 0.84;
    root.add(mesh);
    return { mesh, mat, height, i };
  });
  shadows(root);

  return {
    scene,
    root,
    target: new THREE.Vector3(0.1, 0.95, 0),
    radius: 2.8,
    orbit: (p) => ({ az: lerp(-0.8, 0.35, p), polar: lerp(1.22, 0.98, p), dolly: lerp(1.05, 0.88, p) }),
    update: ({ p, s }) => {
      for (const step of steps) {
        // Steps rise out of the floor one after another…
        const rise = Math.max(0.04, clamp01(s * 1.7 - step.i * 0.14));
        step.mesh.scale.y = rise;
        step.mesh.position.y = (step.height * rise) / 2;
        // …then light orange in turn as you scroll (skill levels).
        const at = 0.16 + (step.i / count) * 0.68;
        const lit = smooth(at, at + 0.1, p);
        step.mat.color.lerpColors(steelColor, orange, lit);
        step.mat.metalness = lerp(0.95, 0.1, lit);
        step.mat.roughness = lerp(0.6, 0.52, lit);
      }
    },
  };
}
