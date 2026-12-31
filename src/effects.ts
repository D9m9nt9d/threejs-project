// Effects are page-only visuals, Nothing here is part of the match.
import * as THREE from "three";
import type { Vec3 } from "@purrnet/cheetah";

export const effects = new THREE.Group();

/* Low graphics */
// tracer
const TRACER_LIFE_MS = 60

/* High graphics */
// tracer
const TRACER_SPEED = 100; // world units per second
const END_OFFSET = 0.6; // how far before the hit point the tracer stops
const TRACER_TAIL = 7; // streak length
const TRACER_TRAIL_LIFE = 0.25; // dim life

// Main effects

const trailMatLow = new THREE.LineBasicMaterial({ color: "#ffd75e" });

/** A shot's line, gone after a moment. */
export function tracer(from: Vec3, to: Vec3): void {
  if (false) { // Low graphics
    const geometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(from.x, from.y, from.z),
      new THREE.Vector3(to.x, to.y, to.z),
    ]);
    const line = new THREE.Line(geometry, trailMatLow);
    effects.add(line);
    setTimeout(() => {
      effects.remove(line);
      geometry.dispose();
    }, TRACER_LIFE_MS);
    return;
  }

  const start = new THREE.Vector3(from.x, from.y, from.z);
  const end = new THREE.Vector3(to.x, to.y, to.z);
  const fullDistance = start.distanceTo(end);
  if (fullDistance < 0.01) return;
  const dir = end.clone().sub(start).divideScalar(fullDistance);

  // pull the end back toward the shooter (never past halfway on close shots)
  const distance = Math.max(fullDistance - END_OFFSET, fullDistance * 0.5);
  end.copy(start).addScaledVector(dir, distance);

  const glow = quad(streakTex, 0xff7a18);
  const core = quad(streakTex, 0xfff4cc);
  const trail = quad(trailTex, 0x9a8c7a);
  const head = new THREE.Vector3();
  const tail = new THREE.Vector3();
  let age = 0;
  let hit = false;

  active.push((dt, camera) => {
    age += dt;
    const travelled = age * TRACER_SPEED;
    head.copy(start).addScaledVector(dir, Math.min(travelled, distance));
    tail.copy(start).addScaledVector(dir, THREE.MathUtils.clamp(travelled - TRACER_TAIL, 0, distance));
    beam(glow, tail, head, 0.28, camera);
    beam(core, tail, head, 0.07, camera);

    beam(trail, start, head, 0.05 + age * 0.3, camera);
    trail.material.opacity = 0.35 * Math.max(0, 1 - age / TRACER_TRAIL_LIFE);

    if (!hit && travelled >= distance) {
      hit = true;
      const back = dir.clone().negate();
      for (let i = 0; i < 8; i++) spark(end, back);
    }

    if (travelled < distance + TRACER_TAIL || age < TRACER_TRAIL_LIFE) return true;
    remove(glow, core, trail);
    return false;
  });
}

// Helper functions, secondary effects

/** Soft texture */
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

const plane = new THREE.PlaneGeometry(1, 1);

/** Return false when finished. */
type Effect = (dt: number, camera: THREE.Camera) => boolean;
const active: Effect[] = [];

const axisX = new THREE.Vector3();
const axisY = new THREE.Vector3();
const axisZ = new THREE.Vector3();
const basis = new THREE.Matrix4();

/** Stretch a quad from a to b and turn it to face the camera. */
function beam(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, width: number, camera: THREE.Camera) {
  axisX.subVectors(b, a);
  const length = axisX.length();
  mesh.visible = length > 0.001;
  if (!mesh.visible) return;
  axisX.divideScalar(length);
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  camera.getWorldPosition(axisZ).sub(mesh.position);
  axisY.crossVectors(axisZ, axisX).normalize();
  axisZ.crossVectors(axisX, axisY);
  mesh.quaternion.setFromRotationMatrix(basis.makeBasis(axisX, axisY, axisZ));
  mesh.scale.set(length, width, 1);
}

function quad(map: THREE.Texture, color: number) {
  const meshMaterial = new THREE.MeshBasicMaterial({
    map, color, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
    side: THREE.DoubleSide
  })
  const mesh = new THREE.Mesh(plane, meshMaterial);
  mesh.visible = false;
  mesh.frustumCulled = false;
  effects.add(mesh);
  return mesh;
}

function remove(...objects: (THREE.Mesh | THREE.Sprite)[]) {
  for (const o of objects) {
    effects.remove(o);
    (o.material as THREE.Material).dispose();
  }
}

function spark(at: THREE.Vector3, back: THREE.Vector3) {
  const mesh = quad(streakTex, 0xffa040);
  const pos = at.clone();
  const tail = new THREE.Vector3();
  const vel = new THREE.Vector3().randomDirection().addScaledVector(back, 0.8).multiplyScalar(4 + Math.random() * 7);
  const life = 0.12 + Math.random() * 0.2;
  let age = 0;
  active.push((dt, camera) => {
    age += dt;
    vel.y -= 20 * dt;
    pos.addScaledVector(vel, dt);
    tail.copy(pos).addScaledVector(vel, -0.035);
    beam(mesh, tail, pos, 0.05, camera);
    mesh.material.opacity = Math.max(0, 1 - age / life);
    if (age < life) return true;
    remove(mesh);
    return false;
  });
}

/** Updates all effects based on delta (in seconds) and the camera. */
export function updateEffects(dt: number, camera: THREE.Camera): void {
  // Backwards so effects spawned this frame start on the next one (cuz using active.push)
  for (let i = active.length - 1; i >= 0; i--) {
    if (!active[i](dt, camera)) active.splice(i, 1);
  }
}