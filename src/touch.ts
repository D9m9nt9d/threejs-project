// Page only: two joysticks and a gun switch button for touch screens. Left moves, right aims and fires.
import { Vec2 } from "@purrnet/cheetah";
import type { Simulation } from "@purrnet/three";
import { create } from "nipplejs";
import { Controls } from "./controls.js";
import type { Runner } from "./runner.js";
import { Waves } from "./waves.js";

export const isTouch = window.matchMedia("(pointer: coarse)").matches;

/** How far a stick must be pushed, from 0 to 1, before it does anything. */
const DEAD_ZONE = 0.25;

const input = new Controls();
input.touch = true;

let move = { x: 0, y: 0 };
/** The last direction aimed at, on the ground. */
let facing = { x: 0, z: -1 };
let aiming = false;
let me: Runner | undefined;

function addStick(selector: string, onMove: (x: number, y: number, force: number) => void): void {
  const zone = document.querySelector<HTMLElement>(selector)!;
  const color = { front: "rgba(0, 0, 0, 0.6)", back: "rgba(0, 0, 0, 0.4)" };
  const stick = create({ zone, mode: "dynamic", size: 120, color });
  stick.on("move", (event) => onMove(event.data.vector.x, event.data.vector.y, event.data.force));
  stick.on("end", () => onMove(0, 0, 0));
}

if (isTouch) {
  document.body.classList.add("touch");

  addStick("#stick-move", (x, y, force) => {
    move = force > DEAD_ZONE ? { x, y } : { x: 0, y: 0 };
  });

  addStick("#stick-aim", (x, y, force) => {
    aiming = force > DEAD_ZONE;
    const length = Math.hypot(x, y);
    // Up on the stick is -z in the world
    if (aiming && length > 0) facing = { x: x / length, z: -y / length };
  });

  // Goes to the next gun you own
  document.querySelector<HTMLButtonElement>("#swap")!.addEventListener("click", () => {
    if (!me) return;
    const owned = me.ownedGuns;
    me.pickGun(owned[(owned.indexOf(me.equippedGun) + 1) % owned.length]!);
  });
}

/** Sends the sticks to the game. Called every frame, before the game's. */
export function updateTouch(sim: Simulation, mine: Runner | undefined): void {
  if (!isTouch) return;
  me = mine;

  // The sticks are hidden while the shop is open, reset them
  document.body.classList.toggle("shopping", Waves.shop);
  if (Waves.shop) {
    move = { x: 0, y: 0 };
    aiming = false;
  }

  // Look where you walk, if not aiming
  const length = Math.hypot(move.x, move.y);
  if (!aiming && length > 0) facing = { x: move.x / length, z: -move.y / length };

  input.move = new Vec2(move.x, move.y);
  input.fire = aiming;
  // Aim is a point in the world, so take one ahead of the runnera
  if (me) input.aim = new Vec2(me.position.x + facing.x * 5, me.position.z + facing.z * 5);
  sim.setInput(input);
}
