import { Match, simulate, Simulated, Vec3, type f32, type i32 } from "@purrnet/cheetah";
import { Enemy, EnemyTypes } from "./enemy.js";
import { Runner, RunnerReset } from "./runner.js";
import { Spit } from "./spit.js";

/** Runs the waves */
export class Waves extends Simulated {
    /** The current wave. 0 before the first start. */
    static wave: i32 = 0;
    /** Seconds left in the break. 0 or less while a wave is on. */
    static breakLeft: f32 = 3;
    /** The shop is open: every 3rd break. */
    static shop = false;
    /** Enemies of this wave still to appear. */
    static toSpawn: i32 = 0;
    static spawnWait: f32 = 0;

    @simulate 
    static tick() {
        let anyoneUp = false;
        for (const runner of Runner.findAll()) {
            if (runner.hp > 0) anyoneUp = true;
        }
        // Everyone is down so start over
        if (!anyoneUp) {
            for (const enemy of Enemy.findAll()) enemy.destroy();
            for (const spit of Spit.findAll()) spit.destroy();
            for (const runner of Runner.findAll()) runner.send(RunnerReset, {});
            Enemy.killed = 0;
            Waves.wave = 0;
            Waves.breakLeft = 3;
            Waves.shop = false;
            Waves.toSpawn = 0;
            return;
        }

        // The break between waves
        if (Waves.breakLeft > 0) {
            // The shop closes early once every player is ready
            if (Waves.shop) {
                let waiting = false;
                for (const runner of Runner.findAll()) {
                    if (runner.readyFor !== Waves.wave) waiting = true;
                }
                if (!waiting) Waves.breakLeft = 0;
            }
            Waves.breakLeft -= Match.deltaTime;
            if (Waves.breakLeft <= 0) {
                Waves.shop = false;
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
            // Each spawn in a wave becomes faster, capped at 0.1s
            const spawned: i32 = 1 + Waves.wave * 2 - Waves.toSpawn;
            Waves.spawnWait = Math.max(0.1, 0.6 - 0.05 * spawned);
            // Every second is a Grunt, others take turns, newest first
            const specials: i32[] = [];
            for (let wave: i32 = Waves.wave; wave >= 2; wave--) {
                for (let i: i32 = 1; i < EnemyTypes.list.length; i++) {
                    if (EnemyTypes.list[i].wave === wave) specials.push(i);
                }
            }
            const index: i32 = 1 + Waves.wave * 2 - Waves.toSpawn;
            let kind: i32 = 0;
            if (index % 2 === 1 && specials.length > 0) kind = specials[Math.trunc(index / 2) % specials.length];
            Waves.toSpawn -= 1;
            const angle = Math.random() * 6.2831853;
            const position = new Vec3(Math.cos(angle) * 15, 0.5, Math.sin(angle) * 15);
            const hp = Enemy.hpFor(kind);
            Enemy.spawn({ kind, hp, maxHp: hp, position });
            return;
        }

        let enemies = 0;
        for (const enemy of Enemy.findAll()) enemies += 1;
        if (enemies > 0) return;
        Waves.shop = Waves.wave % 3 === 0;
        Waves.breakLeft = Waves.shop ? 20 : 5;
    }
}
