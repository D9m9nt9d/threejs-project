import { Match, simulate, Simulated, Vec3, type f32, type i32 } from "@purrnet/cheetah";
import { Enemy, EnemyTypes } from "./enemy.js";
import { Runner } from "./runner.js";

/** Runs the waves */
export class Waves extends Simulated {
    /** The current wave. 0 before the first start. */
    static wave: i32 = 0;
    /** Seconds left in the break. 0 or less while a wave is on. */
    static breakLeft: f32 = 3;
    /** Enemies of this wave still to appear. */
    static toSpawn: i32 = 0;
    static spawnWait: f32 = 0;

    @simulate static tick() {
        let anyoneUp = false;
        for (const runner of Runner.findAll()) {
            if (runner.hp > 0) anyoneUp = true;
        }
        // Everyone is down so start over
        if (!anyoneUp) {
            for (const enemy of Enemy.findAll()) enemy.destroy();
            Enemy.killed = 0;
            Waves.wave = 0;
            Waves.breakLeft = 3;
            Waves.toSpawn = 0;
            return;
        }

        // The break between waves (the shop will go here in the future)
        if (Waves.breakLeft > 0) {
            Waves.breakLeft -= Match.deltaTime;
            if (Waves.breakLeft <= 0) {
                Waves.wave += 1;
                Waves.toSpawn = 1 + Waves.wave * 2;
                Waves.spawnWait = 0;
            }
            return;
        }

        // Enemies appear one by one
        if (Waves.toSpawn > 0) {
            Waves.spawnWait -= Match.deltaTime;
            if (Waves.spawnWait > 0) return;
            Waves.spawnWait = 0.6;
            /* Grunts first
              Sprinters join from wave 3, 
              Interceptors from wave 5 */
            let kind: i32 = 0;
            if (Waves.wave >= 5 && Waves.toSpawn % 4 === 0) kind = 2;
            else if (Waves.wave >= 3 && Waves.toSpawn % 3 === 0) kind = 1;
            Waves.toSpawn -= 1;
            const angle = Math.random() * 6.2831853; // Change to not hard coded later
            const at = new Vec3(Math.cos(angle) * 15, 0.5, Math.sin(angle) * 15);
            Enemy.spawn({ kind: kind, hp: EnemyTypes.list[kind].hp, position: at });
            return;
        }

        let enemies = 0;
        for (const enemy of Enemy.findAll()) enemies += 1;
        if (enemies === 0) Waves.breakLeft = 5;
    }
}
