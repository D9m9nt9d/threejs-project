// The game. Every machine in the match runs this code the same way, tick by tick. Classes that extend Simulated are
// entities. Their fields and decorated methods belong to the match. The page draws them.
import { Events, local, Match, on, Quat, simulate, Simulated, Vec3, view, View, type f32, type i32 } from "@purrnet/cheetah";
import { Controls } from "./controls.js";
import { tracer } from "./effects.js";
import { Enemy } from "./enemy.js";
import { Weapons } from "./weapons.js";

/** A player's runner. Move with WASD or the arrow keys, aim with the mouse, shoot with the left button. */
export class Runner extends Simulated {
    /** Pulls a point outside the ground circle back to its edge. */
    static keepInside(at: Vec3): Vec3 {
        // The ground's radius (20, see main.ts) minus the runner's own (0.4)
        const limit = 19.6;
        const flat = new Vec3(at.x, 0, at.z);
        const distance = flat.length();
        if (distance <= limit) return at;
        const edge = flat.scale(limit / distance);
        return new Vec3(edge.x, at.y, edge.z);
    }

    /** Speed in units per second. */
    speed = 5;
    hp: i32 = 100;
    moving = false;
    /** Where it's heading, per second. Interceptors use it to cut you off. */
    velocity = Vec3.zero;
    /** Index into Weapons.list (weapons.ts). */
    equippedGun: i32 = 0;
    /** Seconds until the gun can fire again. */
    reload: f32 = 0;
    /** Seconds until a downed runner gets up .*/
    down: f32 = 0;

    /** How many players have joined. Picks the next starting place. */
    static joined: i32 = 0;

    /** Only on this machine: how far into a stride the model is. */
    @local stride = 0;

    /** Runs every tick on every machine. */
    @simulate run(controls: Controls) {
        this.reload -= Match.deltaTime;
        this.moving = false;
        this.velocity = Vec3.zero;

        if (this.hp <= 0) {
            this.down -= Match.deltaTime;
            if (this.down <= 0) {
                this.hp = 100;
                this.position = new Vec3(0, 0.5, 0);
                this.snap();
            }
            return;
        }

        const step = new Vec3(controls.move.x, 0, -controls.move.y);
        if (step.x !== 0 || step.z !== 0) {
            this.moving = true;
            this.velocity = step.normalized().scale(this.speed);
            this.position = Runner.keepInside(this.position.add(step.normalized().scale(this.speed * Match.deltaTime)));
        }

        const look = new Vec3(controls.aim.x - this.position.x, 0, controls.aim.y - this.position.z);
        if (look.length() < 0.1) return;
        const way = look.normalized();
        this.rotation = Quat.lookRotation(way);

        if (!controls.fire || this.reload > 0) return;
        this.reload = Weapons.list[this.equippedGun].fireDelay;

        // The nearest enemy whose body the line of fire crosses
        let hit: Enemy | null = null;
        let reach = 25;
        for (const enemy of Enemy.findAll()) {
            const to = enemy.position.sub(this.position);
            const along = to.dot(way);
            if (along > 0 && along < reach && to.sub(way.scale(along)).length() < 0.5) {
                hit = enemy;
                reach = along;
            }
        }
        if (hit !== null) hit.hurt(Weapons.list[this.equippedGun].damage);

        const from = this.position;
        const end = this.position.add(way.scale(reach));
        View(() => tracer(from, end));
    }

    hurt(damage: i32): void {
        if (this.hp <= 0) return;
        this.hp -= damage;
        if (this.hp <= 0) this.down = 3;
    }

    /** Spawns a runner for each player who joins, unless they came back and still have theirs. */
    @on(Events.PlayerJoined) static join(e: Events.PlayerJoined) {
        for (const theirs of Runner.findAll()) {
            if (theirs.owner === e.player) return;
        }
        Runner.joined += 1;
        const at = new Vec3((Runner.joined % 4) * 2 - 3, 0.5, Math.trunc(Runner.joined / 4) * 2);
        Runner.spawn({ position: at, owner: e.player });
    }

    /** Runs every frame on this machine. Hides a downed runner and bobs a moving one. */
    @view bob(model: { position: { y: number }; visible: boolean }) {
        model.visible = this.hp > 0;
        this.stride = this.moving ? this.stride + 0.3 : 0;
        model.position.y += Math.abs(Math.sin(this.stride)) * 0.15;
    }

    /** Removes a player's runner when they leave. */
    @on(Events.PlayerLeft) static leave(e: Events.PlayerLeft) {
        for (const runner of Runner.findAll()) {
            if (runner.owner === e.player) runner.destroy();
        }
    }
}
