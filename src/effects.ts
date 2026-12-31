// Effects are page-only visuals, Nothing here is part of the match.
import * as THREE from "three";
import type { Vec3 } from "@purrnet/cheetah";

export const effects = new THREE.Group();

const LOW_GRAPHICS: boolean = false;

/* Low graphics */
const TRACER_LIFE = 0.06; // in seconds

/* High graphics */
const TRACER_SPEED = 100; // world units per second
const END_OFFSET = 0.6; // how far before the hit point the tracer stops
const TRACER_TAIL = 7; // streak length
const TRACER_TRAIL_LIFE = 0.25; // dim life
const SPARKS_PER_HIT = 8;

/* Pool sizes. When a pool is full, the oldest entry is reused. */
const MAX_TRACERS = 256;
const MAX_SPARKS = 512;

/* ---------- pools: everything is allocated once ---------- */
const tracers = Array.from({ length: MAX_TRACERS }, () => ({
  alive: false, hit: false, age: 0, distance: 0,
  start: new THREE.Vector3(), end: new THREE.Vector3(), dir: new THREE.Vector3(),
}));
const sparks = Array.from({ length: MAX_SPARKS }, () => ({
  alive: false, age: 0, life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(),
}));
let nextTracer = 0;
let nextSpark = 0;

/* ---------- textures ---------- */
function makeTexture(w: number, h: number, alpha: (u: number, v: number) => number) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = alpha(x / (w - 1), y / (h - 1));
      data.set([255, 255, 255, Math.round(255 * THREE.MathUtils.clamp(a, 0, 1))], (y * w + x) * 4);
    }
  }
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const soft = (d: number, sharp: number) => Math.exp(-d * d * sharp) * Math.max(0, 1 - d * d);
const streakTex = makeTexture(64, 32, (u, v) => soft(v * 2 - 1, 5) * u ** 1.6 * Math.min(1, (1 - u) * 12));
const trailTex = makeTexture(64, 16, (u, v) => soft(v * 2 - 1, 3) * Math.min(1, u * 8, (1 - u) * 8));

/* ---------- batches: one draw call each ---------- */
const plane = new THREE.PlaneGeometry(1, 1);
const white = new THREE.Color(1, 1, 1);

function batch(map: THREE.Texture, capacity: number) {
  const mesh = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }), capacity);
  mesh.setColorAt(0, white); // creates the color buffer up front
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  effects.add(mesh);
  return mesh;
}
const streaks = batch(streakTex, MAX_TRACERS * 2 + MAX_SPARKS);
const trails = batch(trailTex, MAX_TRACERS);

const linePos = new THREE.BufferAttribute(new Float32Array(MAX_TRACERS * 6), 3);
linePos.setUsage(THREE.DynamicDrawUsage);
const lineGeo = new THREE.BufferGeometry().setAttribute("position", linePos);
lineGeo.setDrawRange(0, 0);
const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: "#ffd75e" }));
lines.frustumCulled = false;
effects.add(lines);

const GLOW = new THREE.Color(0xff7a18);
const CORE = new THREE.Color(0xfff4cc);
const TRAIL = new THREE.Color(0x9a8c7a);
const SPARK = new THREE.Color(0xffa040);

/* ---------- scratch objects ---------- */
const axisX = new THREE.Vector3();
const axisY = new THREE.Vector3();
const axisZ = new THREE.Vector3();
const mid = new THREE.Vector3();
const head = new THREE.Vector3();
const tail = new THREE.Vector3();
const eye = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const tint = new THREE.Color();

/** Add one camera-facing quad from a to b. With additive blending, dimming the color is fading. */
function beam(mesh: THREE.InstancedMesh, a: THREE.Vector3, b: THREE.Vector3, width: number, color: THREE.Color, opacity: number) {
  axisX.subVectors(b, a);
  if (axisX.lengthSq() < 1e-6) return;
  mid.addVectors(a, b).multiplyScalar(0.5);
  axisZ.subVectors(eye, mid);
  axisY.crossVectors(axisZ, axisX).normalize();
  axisZ.crossVectors(axisX, axisY).normalize();
  axisY.multiplyScalar(width);
  matrix.makeBasis(axisX, axisY, axisZ).setPosition(mid);
  mesh.setMatrixAt(mesh.count, matrix);
  mesh.setColorAt(mesh.count, tint.copy(color).multiplyScalar(opacity));
  mesh.count++;
}

/** A shot's line, gone after a moment. */
export function tracer(from: Vec3, to: Vec3): void {
  const t = tracers[nextTracer];
  t.start.set(from.x, from.y, from.z);
  t.end.set(to.x, to.y, to.z);
  const full = t.start.distanceTo(t.end);
  if (full < 0.01) return;
  nextTracer = (nextTracer + 1) % MAX_TRACERS;
  t.dir.subVectors(t.end, t.start).divideScalar(full);
  t.distance = LOW_GRAPHICS ? full : Math.max(full - END_OFFSET, full * 0.5);
  t.end.copy(t.start).addScaledVector(t.dir, t.distance);
  t.age = 0;
  t.hit = false;
  t.alive = true;
}

function spark(at: THREE.Vector3, dir: THREE.Vector3) {
  const s = sparks[nextSpark];
  nextSpark = (nextSpark + 1) % MAX_SPARKS;
  s.pos.copy(at);
  s.vel.randomDirection().addScaledVector(dir, -0.8).multiplyScalar(4 + Math.random() * 7);
  s.life = 0.12 + Math.random() * 0.2;
  s.age = 0;
  s.alive = true;
}

function upload(attr: THREE.BufferAttribute, items: number) {
  attr.clearUpdateRanges();
  if (items === 0) return;
  attr.addUpdateRange(0, items * attr.itemSize);
  attr.needsUpdate = true;
}

/** Updates all effects based on delta (in seconds) and the camera. */
export function updateEffects(dt: number, camera: THREE.Camera): void {
  camera.getWorldPosition(eye);
  streaks.count = 0;
  trails.count = 0;
  let segments = 0;

  for (const t of tracers) {
    if (!t.alive) continue;
    t.age += dt;

    if (LOW_GRAPHICS) {
      linePos.setXYZ(segments * 2, t.start.x, t.start.y, t.start.z);
      linePos.setXYZ(segments * 2 + 1, t.end.x, t.end.y, t.end.z);
      segments++;
      t.alive = t.age < TRACER_LIFE;
      continue;
    }

    const travelled = t.age * TRACER_SPEED;
    head.copy(t.start).addScaledVector(t.dir, Math.min(travelled, t.distance));
    tail.copy(t.start).addScaledVector(t.dir, THREE.MathUtils.clamp(travelled - TRACER_TAIL, 0, t.distance));
    beam(streaks, tail, head, 0.28, GLOW, 1);
    beam(streaks, tail, head, 0.07, CORE, 1);
    if (t.age < TRACER_TRAIL_LIFE) {
      beam(trails, t.start, head, 0.05 + t.age * 0.3, TRAIL, 0.35 * (1 - t.age / TRACER_TRAIL_LIFE));
    }

    if (!t.hit && travelled >= t.distance) {
      t.hit = true;
      for (let i = 0; i < SPARKS_PER_HIT; i++) spark(t.end, t.dir);
    }
    t.alive = travelled < t.distance + TRACER_TAIL || t.age < TRACER_TRAIL_LIFE;
  }

  for (const s of sparks) {
    if (!s.alive) continue;
    s.age += dt;
    if (s.age >= s.life) { s.alive = false; continue; }
    s.vel.y -= 20 * dt;
    s.pos.addScaledVector(s.vel, dt);
    tail.copy(s.pos).addScaledVector(s.vel, -0.035);
    beam(streaks, tail, s.pos, 0.05, SPARK, 1 - s.age / s.life);
  }

  for (const mesh of [streaks, trails]) {
    upload(mesh.instanceMatrix, mesh.count);
    upload(mesh.instanceColor!, mesh.count);
  }
  lineGeo.setDrawRange(0, segments * 2);
  upload(linePos, segments * 2);
}