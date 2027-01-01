// Effects are page-only visuals, Nothing here is part of the match.
import * as THREE from "three";
import type { Vec3 } from "@purrnet/cheetah";
import type { Enemy } from "./enemy";

export const effects = new THREE.Group();

let LOW_GRAPHICS: boolean = false;

// Testing only, change later
window.addEventListener("keydown", (e) => {
  if (e.code !== "KeyF" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  LOW_GRAPHICS = !LOW_GRAPHICS;
});

/* Low graphics */
const TRACER_LIFE = 0.06; // in seconds
const LOW_COLOR = new THREE.Color('#ffD75e');
const LOW_RING_SEGMENTS = 24;
const LOW_SPOKES = 8;

/* High graphics */
const TRACER_SPEED = 100; // world units per second
// const END_OFFSET = 0.6; // how far before the hit point the tracer stops
const TRACER_TAIL = 7; // streak length
const TRACER_TRAIL_LIFE = 0.25; // dim life
const SPARKS_PER_HIT = 8;
const GLOW = new THREE.Color('#ff7a18');

/** A shot's line, gone after a moment. */
export function tracer(from: Vec3, to: Vec3, color?: THREE.ColorRepresentation): void {
  const t = tracers[nextTracer];
  t.start.set(from.x, from.y, from.z);
  t.end.set(to.x, to.y, to.z);
  const full = t.start.distanceTo(t.end);
  if (full < 0.01) return;
  nextTracer = (nextTracer + 1) % MAX_TRACERS;
  t.dir.subVectors(t.end, t.start).divideScalar(full);
  // t.distance = LOW_GRAPHICS ? full : Math.max(full - END_OFFSET, full * 0.5);
  t.distance = full;
  // t.end.copy(t.start).addScaledVector(t.dir, t.distance);
  t.age = 0;
  t.hit = false;
  t.color.set(color ?? (LOW_GRAPHICS ? LOW_COLOR : GLOW));
  t.alive = true;
}

/* Heal particles */
const MOTES_PER_HEAL = 10;
const MOTE_LIFE = 0.4; // travel time
const MOTE_GAP = 0.018; // delay between motes
const BLOOM_LIFE = 0.4; // ring on the healed target
const CROSSES_PER_BLOOM = 5;
const HEAL = new THREE.Color('#4dff7a');
const HEAL_CORE = new THREE.Color('#e4ffe9');

/** Healing particles. */
export function healParticles(from: Enemy, to: Enemy): void {
  for (let i = 0; i < MOTES_PER_HEAL; i++) {
    const m = motes[nextMote];
    nextMote = (nextMote + 1) % MAX_MOTES;
    m.from.set(from.position.x, from.position.y, from.position.z);
    m.to.set(to.position.x, to.position.y, to.position.z);
    m.source = from;
    m.target = to;
    m.age = -i * MOTE_GAP;
    m.phase = (i % 2) * Math.PI + i * 0.25;
    m.alive = true;
  }
  const b = blooms[nextBloom];
  nextBloom = (nextBloom + 1) % MAX_BLOOMS;
  b.from.set(from.position.x, from.position.y, from.position.z);
  b.at.set(to.position.x, to.position.y, to.position.z);
  b.source = from;
  b.target = to;
  b.age = 0;
  b.alive = true;
}

/* Explosions */
const DEBRIS_PER_BLAST = 48;
const PUFFS_PER_BLAST = 14;
const BLAST_LIFE = 1.1;
const BLAST_EXPAND = 0.35;
const BLAST = new THREE.Color('#ff5a1f');
const FIRE_HOT = new THREE.Color('#ffe6a0');
const FIRE_COOL = new THREE.Color('#8a1500');
const SMOKE = new THREE.Color('#777777');

/** Fireball and a shockwave. */
export function explosionParticles(at: Vec3, radius: number): void {
  const b = blasts[nextBlast];
  nextBlast = (nextBlast + 1) % MAX_BLASTS;
  b.at.set(at.x, at.y, at.z);
  b.radius = radius;
  b.age = 0;
  b.alive = true;
  if (LOW_GRAPHICS) return;

  for (let i = 0; i < DEBRIS_PER_BLAST; i++) {
    const d = debris[nextDebris];
    nextDebris = (nextDebris + 1) % MAX_DEBRIS;
    const angle = ((i + Math.random()) / DEBRIS_PER_BLAST) * Math.PI * 2;
    const length = radius * (0.45 + Math.random() * 0.55);
    d.from.set(at.x, at.y, at.z);
    d.reach.set(Math.cos(angle) * length, 0, Math.sin(angle) * length);
    d.lift = radius * (0.1 + Math.random() * 0.45);
    d.life = 0.35 + Math.random() * 0.4;
    d.age = 0;
    d.alive = true;
  }

  for (let i = 0; i < PUFFS_PER_BLAST; i++) {
    const p = puffs[nextPuff];
    nextPuff = (nextPuff + 1) % MAX_PUFFS;
    const angle = Math.random() * Math.PI * 2;
    const length = i === 0 ? 0 : radius * Math.random() * 0.55;
    p.from.set(at.x, at.y + radius * 0.1, at.z);
    p.reach.set(Math.cos(angle) * length, Math.random() * radius * 0.35, Math.sin(angle) * length);
    p.size = radius * (0.5 + Math.random() * 0.4);
    p.life = 0.3 + Math.random() * 0.2; // time on fire, then smoke
    p.age = -Math.random() * 0.06;
    p.alive = true;
  }
}

/* Pool sizes. When a pool is full, the oldest entry is reused. */
const MAX_TRACERS = 256;
const MAX_SPARKS = 512;
const MAX_MOTES = 320;
const MAX_BLOOMS = 64;
const MAX_BLASTS = 32;
const MAX_DEBRIS = 768;
const MAX_PUFFS = 384;

/* ---------- pools: everything is allocated once ---------- */
const tracers = Array.from({ length: MAX_TRACERS }, () => ({
  alive: false, hit: false, age: 0, distance: 0, color: new THREE.Color(),
  start: new THREE.Vector3(), end: new THREE.Vector3(), dir: new THREE.Vector3(),
}));
const sparks = Array.from({ length: MAX_SPARKS }, () => ({
  alive: false, age: 0, life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(),
}));
let nextTracer = 0;
let nextSpark = 0;

const motes = Array.from({ length: MAX_MOTES }, () => ({
  alive: false, age: 0, phase: 0, from: new THREE.Vector3(), to: new THREE.Vector3(),
  source: null as Enemy | null, target: null as Enemy | null,
}));
const blooms = Array.from({ length: MAX_BLOOMS }, () => ({
  alive: false, age: 0, from: new THREE.Vector3(), at: new THREE.Vector3(),
  source: null as Enemy | null, target: null as Enemy | null,
}));
let nextMote = 0;
let nextBloom = 0;

const blasts = Array.from({ length: MAX_BLASTS }, () => ({
  alive: false, age: 0, radius: 0, at: new THREE.Vector3(),
}));
const debris = Array.from({ length: MAX_DEBRIS }, () => ({
  alive: false, age: 0, life: 0, lift: 0, from: new THREE.Vector3(), reach: new THREE.Vector3(),
}));
const puffs = Array.from({ length: MAX_PUFFS }, () => ({
  alive: false, age: 0, life: 0, size: 0, from: new THREE.Vector3(), reach: new THREE.Vector3(),
}));
let nextBlast = 0;
let nextDebris = 0;
let nextPuff = 0;

/* ---------- textures ---------- */
function makeTexture(w: number, h: number, alpha: (u: number, v: number) => number, gray = false) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = Math.round(255 * THREE.MathUtils.clamp(alpha(x / (w - 1), y / (h - 1)), 0, 1));
      const c = gray ? a : 255;
      data.set([c, c, c, a], (y * w + x) * 4);
    }
  }
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const soft = (d: number, sharp: number) => Math.exp(-d * d * sharp) * Math.max(0, 1 - d * d);
const radial = (u: number, v: number) => Math.hypot(u * 2 - 1, v * 2 - 1);
const streakTex = makeTexture(64, 32, (u, v) => soft(v * 2 - 1, 5) * u ** 1.6 * Math.min(1, (1 - u) * 12));
const trailTex = makeTexture(64, 16, (u, v) => soft(v * 2 - 1, 3) * Math.min(1, u * 8, (1 - u) * 8));
const glowTex = makeTexture(64, 64, (u, v) => soft(radial(u, v), 3));
const ringTex = makeTexture(128, 128, (u, v) => {
  const d = radial(u, v);
  if (d > 1) return 0;
  return Math.exp(-(((d - 0.93) / 0.045) ** 2)) + 0.22 * d ** 4;
});
const smokeTex = makeTexture(64, 64, (u, v) => {
  const x = u * 2 - 1, y = v * 2 - 1;
  const lumps = 0.8 + 0.2 * Math.sin(x * 7 + y * 3) * Math.sin(y * 8 - x * 2);
  return soft(radial(u, v), 1.5) * lumps;
}, true);

/* ---------- batches: one draw call each ---------- */
const plane = new THREE.PlaneGeometry(1, 1);
const white = new THREE.Color(1, 1, 1);

function batch(map: THREE.Texture, capacity: number, blend: THREE.MeshBasicMaterialParameters = { blending: THREE.AdditiveBlending }) {
  const mesh = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false, fog: false,
    side: THREE.DoubleSide, ...blend,
  }), capacity);
  mesh.setColorAt(0, white); // creates the color buffer up front
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  effects.add(mesh);
  return mesh;
}

// tracers 2 quads, sparks 1, motes 3, blooms 2 per cross, debris 1
const streaks = batch(streakTex, MAX_TRACERS * 2 + MAX_SPARKS + MAX_MOTES * 3 + MAX_BLOOMS * CROSSES_PER_BLOOM * 2 + MAX_DEBRIS);
const trails = batch(trailTex, MAX_TRACERS);
const glows = batch(glowTex, MAX_MOTES + MAX_BLOOMS * 2 + MAX_BLASTS * 2 + MAX_PUFFS);
const rings = batch(ringTex, MAX_BLOOMS + MAX_BLASTS);
// background * (1 - texture * instance color)
const smoke = batch(smokeTex, MAX_PUFFS, {
  blending: THREE.CustomBlending,
  blendSrc: THREE.ZeroFactor,
  blendDst: THREE.OneMinusSrcColorFactor,
});
smoke.renderOrder = -1;

const MAX_LINES = MAX_TRACERS + MAX_MOTES + MAX_BLOOMS * 2 + MAX_BLASTS * (LOW_RING_SEGMENTS + LOW_SPOKES);
const linePos = new THREE.BufferAttribute(new Float32Array(MAX_LINES * 6), 3);
linePos.setUsage(THREE.DynamicDrawUsage);
const lineGeo = new THREE.BufferGeometry().setAttribute("position", linePos);
const lineColor = new THREE.BufferAttribute(new Float32Array(MAX_LINES * 8), 4); // RGBA
lineColor.setUsage(THREE.DynamicDrawUsage);
lineGeo.setAttribute("color", lineColor);
lineGeo.setDrawRange(0, 0);
const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
lines.frustumCulled = false;
effects.add(lines);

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
const point = new THREE.Vector3();
const side = new THREE.Vector3();
const lift = new THREE.Vector3();
const eye = new THREE.Vector3();
const camRight = new THREE.Vector3();
const camQuat = new THREE.Quaternion();
const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const UP = new THREE.Vector3(0, 1, 0);
const scale = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const tint = new THREE.Color();
const mix = new THREE.Color();
let segments = 0;

function push(mesh: THREE.InstancedMesh, color: THREE.Color, opacity: number) {
  mesh.setMatrixAt(mesh.count, matrix);
  mesh.setColorAt(mesh.count, tint.copy(color).multiplyScalar(opacity));
  mesh.count++;
}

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
  push(mesh, color, opacity);
}

/** A square of `size`, facing the camera unless another rotation is given. */
function sprite(mesh: THREE.InstancedMesh, at: THREE.Vector3, size: number, color: THREE.Color, opacity: number, rotation = camQuat) {
  matrix.compose(at, rotation, scale.setScalar(size));
  push(mesh, color, opacity);
}

function line(a: THREE.Vector3, b: THREE.Vector3, color: THREE.Color, opacity = 1) {
  linePos.setXYZ(segments * 2, a.x, a.y, a.z);
  linePos.setXYZ(segments * 2 + 1, b.x, b.y, b.z);
  lineColor.setXYZW(segments * 2, color.r, color.g, color.b, opacity);
  lineColor.setXYZW(segments * 2 + 1, color.r, color.g, color.b, opacity);
  segments++;
}

/** Where a heal mote is along its arc. `twist` is the spiral's radius. */
function motePoint(out: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, p: number, phase: number, twist: number) {
  out.lerpVectors(from, to, p);
  const swell = Math.sin(p * Math.PI);
  out.y += swell * 1.2;
  side.subVectors(to, from).cross(UP).normalize();
  const angle = phase + p * Math.PI * 4;
  out.addScaledVector(side, Math.cos(angle) * twist * swell);
  out.y += Math.sin(angle) * twist * swell;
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

/** Copies a living enemy's position. Once it dies, `out` keeps the last position. */
function follow(out: THREE.Vector3, enemy: Enemy | null): Enemy | null {
  if (!enemy || !enemy.alive) return null;
  out.set(enemy.position.x, enemy.position.y, enemy.position.z);
  return enemy;
}

function updateHeals(dt: number) {
  for (const m of motes) {
    if (!m.alive) continue;
    m.age += dt;
    const p = m.age / MOTE_LIFE;
    if (p >= 1) { m.alive = false; continue; }
    m.source = follow(m.from, m.source);
    m.target = follow(m.to, m.target);
    if (p < 0) continue;

    if (LOW_GRAPHICS) {
      motePoint(head, m.from, m.to, p, 0, 0);
      motePoint(tail, m.from, m.to, Math.max(0, p - 0.06), 0, 0);
      line(tail, head, HEAL);
      continue;
    }

    motePoint(head, m.from, m.to, p, m.phase, 0.45);
    sprite(glows, head, 0.45, HEAL, 0.9);
    point.copy(head);
    for (let i = 1; i <= 3; i++) {
      motePoint(tail, m.from, m.to, Math.max(0, p - i * 0.055), m.phase, 0.45);
      beam(streaks, tail, point, 0.22 - i * 0.04, HEAL, 1.1 - i * 0.25);
      point.copy(tail);
    }
  }

  for (const b of blooms) {
    if (!b.alive) continue;
    b.age += dt;
    b.source = follow(b.from, b.source);
    b.target = follow(b.at, b.target);

    // Small flash on the healer as the streams leave
    if (!LOW_GRAPHICS && b.age < 0.2) sprite(glows, b.from, 1.4, HEAL, 0.7 * (1 - b.age / 0.2));

    const p = (b.age - MOTE_LIFE) / BLOOM_LIFE; // starts as the first mote lands
    if (p >= 1) { b.alive = false; continue; }
    if (p < 0) continue;

    if (LOW_GRAPHICS) {
      // One rising plus
      point.copy(b.at).y += 0.6 + p * 0.8;
      head.copy(point).addScaledVector(camRight, -0.25);
      tail.copy(point).addScaledVector(camRight, 0.25);
      line(head, tail, HEAL);
      head.copy(point).y -= 0.25;
      tail.copy(point).y += 0.25;
      line(head, tail, HEAL);
      continue;
    }

    const fade = 1 - p;
    sprite(glows, b.at, 1.5 + p * 1.5, HEAL, 0.8 * fade * fade);
    point.copy(b.at).y += 0.05 + p * 1.2;
    sprite(rings, point, 1 + 2 * (1 - fade ** 3), HEAL, fade, flat);

    for (let i = 0; i < CROSSES_PER_BLOOM; i++) {
      const angle = i * 2.4;
      point.copy(b.at);
      point.x += Math.cos(angle) * 0.7;
      point.z += Math.sin(angle) * 0.7;
      point.y += (i % 3) * 0.3 + p * 1.6;
      const size = 0.22 * Math.sin(p * Math.PI);
      head.copy(point).addScaledVector(camRight, -size);
      tail.copy(point).addScaledVector(camRight, size);
      beam(streaks, head, tail, 0.18, HEAL_CORE, 1);
      head.copy(point).y -= size;
      tail.copy(point).y += size;
      beam(streaks, head, tail, 0.18, HEAL_CORE, 1);
    }
  }
}

function updateBlasts(dt: number) {
  for (const b of blasts) {
    if (!b.alive) continue;
    b.age += dt;
    const p = b.age / BLAST_LIFE;
    if (p >= 1) { b.alive = false; continue; }
    const spread = 1 - (1 - Math.min(1, b.age / BLAST_EXPAND)) ** 3;
    const opacity = (1 - p) ** 2;

    if (LOW_GRAPHICS) {
      const r = b.radius * spread;
      for (let i = 0; i < LOW_RING_SEGMENTS; i++) {
        const a0 = (i / LOW_RING_SEGMENTS) * Math.PI * 2;
        const a1 = ((i + 1) / LOW_RING_SEGMENTS) * Math.PI * 2;
        head.set(b.at.x + Math.cos(a0) * r, b.at.y + 0.05, b.at.z + Math.sin(a0) * r);
        tail.set(b.at.x + Math.cos(a1) * r, b.at.y + 0.05, b.at.z + Math.sin(a1) * r);
        line(head, tail, BLAST, opacity);
      }
      if (b.age < 0.25) {
        for (let i = 0; i < LOW_SPOKES; i++) {
          const a = (i / LOW_SPOKES) * Math.PI * 2;
          lift.set(Math.cos(a), 0.35, Math.sin(a)).multiplyScalar(r);
          head.copy(b.at).add(lift);
          tail.copy(b.at).addScaledVector(lift, 0.4);
          line(tail, head, FIRE_HOT, 1 - b.age / 0.25);
        }
      }
      continue;
    }

    point.copy(b.at).y += 0.05;
    sprite(rings, point, (b.radius * 2 * spread) / 0.93, BLAST, opacity, flat);
    if (b.age < 0.12) sprite(glows, b.at, b.radius * 2.2, CORE, 1 - b.age / 0.12);
    sprite(glows, b.at, b.radius * 2.6, BLAST, 0.6 * (1 - p) ** 3);
  }
  if (LOW_GRAPHICS) return;

  for (const d of debris) {
    if (!d.alive) continue;
    d.age += dt;
    const p = d.age / d.life;
    if (p >= 1) { d.alive = false; continue; }
    const q = Math.max(0, p - 0.12);
    head.copy(d.from).addScaledVector(d.reach, 1 - (1 - p) ** 3);
    head.y += d.lift * 4 * p * (1 - p); // up and back down
    tail.copy(d.from).addScaledVector(d.reach, 1 - (1 - q) ** 3);
    tail.y += d.lift * 4 * q * (1 - q);
    mix.lerpColors(FIRE_HOT, BLAST, p);
    beam(streaks, tail, head, 0.12 * (1 - p) + 0.05, mix, 1 - THREE.MathUtils.smoothstep(p, 0.3, 1));
  }

  for (const f of puffs) {
    if (!f.alive) continue;
    f.age += dt;
    if (f.age < 0) continue;
    const p = f.age / f.life; // 0..1 burning, 1..3 smoke
    if (p >= 3) { f.alive = false; continue; }
    head.copy(f.from).addScaledVector(f.reach, 1 - Math.exp(-p * 3));
    head.y += Math.max(0, p - 0.5) * 0.5; // smoke rises
    const size = f.size * (0.4 + 0.6 * Math.min(1, p * 2) + p * 0.15);
    if (p < 1) {
      mix.lerpColors(FIRE_HOT, BLAST, Math.min(1, p * 2));
      if (p > 0.5) mix.lerp(FIRE_COOL, (p - 0.5) * 2);
      sprite(glows, head, size, mix, 1 - THREE.MathUtils.smoothstep(p, 0.3, 1));
    }
    const haze = THREE.MathUtils.smoothstep(p, 0.4, 1.2) * (1 - THREE.MathUtils.smoothstep(p, 1.2, 3));
    if (haze > 0) sprite(smoke, head, size, SMOKE, 0.8 * haze);
  }
}

/** Updates all effects based on delta (in seconds) and the camera. */
export function updateEffects(dt: number, camera: THREE.Camera): void {
  camera.getWorldPosition(eye);
  camera.getWorldQuaternion(camQuat);
  camRight.set(1, 0, 0).applyQuaternion(camQuat);
  streaks.count = trails.count = glows.count = rings.count = smoke.count = 0;
  segments = 0;

  for (const t of tracers) {
    if (!t.alive) continue;
    t.age += dt;

    if (LOW_GRAPHICS) {
      line(t.start, t.end, t.color);
      t.alive = t.age < TRACER_LIFE;
      continue;
    }

    const travelled = t.age * TRACER_SPEED;
    head.copy(t.start).addScaledVector(t.dir, Math.min(travelled, t.distance));
    tail.copy(t.start).addScaledVector(t.dir, THREE.MathUtils.clamp(travelled - TRACER_TAIL, 0, t.distance));
    beam(streaks, tail, head, 0.28, t.color, 1);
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

  updateHeals(dt);
  updateBlasts(dt);

  for (const mesh of [streaks, trails, glows, rings, smoke]) {
    upload(mesh.instanceMatrix, mesh.count);
    upload(mesh.instanceColor!, mesh.count);
  }
  lineGeo.setDrawRange(0, segments * 2);
  upload(linePos, segments * 2);
  upload(lineColor, segments * 2);
}