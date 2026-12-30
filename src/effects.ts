// Effects are page-only visuals, Nothing here is part of the match.
import * as THREE from "three";
import type { Vec3 } from "@purrnet/cheetah";

export const effects = new THREE.Group();

const paint = new THREE.LineBasicMaterial({ color: "#ffd75e" });

/** A shot's line, gone after a moment. */
export function tracer(from: Vec3, to: Vec3): void {
    const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(from.x, from.y, from.z),
        new THREE.Vector3(to.x, to.y, to.z),
    ]);
    const line = new THREE.Line(geometry, paint);
    effects.add(line);
    setTimeout(() => {
        effects.remove(line);
        geometry.dispose();
    }, 60);
}
