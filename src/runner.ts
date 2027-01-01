// The game. Every machine in the match runs this code the same way, tick by tick. Classes that extend Simulated are
// entities. Their fields and decorated methods belong to the match. The page draws them.
import { command, Events, local, Match, MatchEvent, noPlayer, on, Quat, simulate, Simulated, Vec3, verified, view, View, withOwnership, type f32, type i32 } from "@purrnet/cheetah";
import { Controls } from "./controls.js";
import { tracer } from "./effects.js";
import { playSound } from "./sounds.js";
import { Enemy, EnemyHit, EnemyTypes } from "./enemy.js";
import { Waves } from "./waves.js";
import { Weapons } from "./weapons.js";
import type { Object3D } from "three";

/** An enemy hit a runner. */
export class RunnerHit extends MatchEvent {
    damage: i32 = 0;
}

/** An enemy died, and this is the runner's share. */
export class RunnerPaid extends MatchEvent {
    amount: i32 = 0;
}

/** Game over: money and upgrades are lost. */
export class RunnerReset extends MatchEvent { }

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

    /** What an upgrade costs: 0 heal, 1 damage, 2 fire rate. Levels cost more each time. */
    static price(item: i32, damageLevel: i32, rateLevel: i32): i32 {
        if (item === 0) return 30;
        if (item === 1) return 50 + damageLevel * 25;
        return 50 + rateLevel * 25;
    }

    /** Speed in units per second. */
    speed = 5;
    hp: i32 = 100;
    /** Where it's heading, per second. Interceptors use it to cut you off. */
    velocity = Vec3.zero;
    money: i32 = 0;
    damageLevel: i32 = 0;
    rateLevel: i32 = 0;
    /** The wave after which this player pressed Ready. */
    readyFor: i32 = 0;
    /** Index into Weapons.list (weapons.ts). */
    equippedGun: i32 = 0;
    /** The guns this player has, as indexes into Weapons.list. */
    ownedGuns: i32[] = [0];
    /** Seconds until the gun can fire again. */
    reload: f32 = 0;
    /** Seconds until a downed runner gets up .*/
    down: f32 = 0;

    /** How many players have joined. Picks the next starting place. */
    static joined: i32 = 0;

    /** Only on this machine: how far into a stride the model is. */
    @local stride = 0;

    /** Runs every tick on every machine. */
    @simulate
    run(controls: Controls) {
        // Only counts down while reloading, so an idle gun's state doesn't change every tick
        if (this.reload > 0) this.reload -= Match.deltaTime;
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
            this.velocity = step.normalized().scale(this.speed);
            this.position = Runner.keepInside(this.position.add(step.normalized().scale(this.speed * Match.deltaTime)));
        }

        const look = new Vec3(controls.aim.x - this.position.x, 0, controls.aim.y - this.position.z);
        if (look.length() < 0.1) return;
        const way = look.normalized();
        this.rotation = Quat.lookRotation(way);

        // No shooting while the shop is open
        if (!controls.fire || this.reload > 0 || Waves.shop) return;
        // Each fire rate level takes 10% off the delay
        this.reload = Weapons.list[this.equippedGun].fireDelay * (1 - 0.1 * this.rateLevel);

        // The nearest enemy whose body the line of fire crosses
        let hit: Enemy | null = null;
        let radius = 0;
        let reach = 30;
        for (const enemy of Enemy.findAll()) {
            const to = enemy.position.sub(this.position);
            const along = to.dot(way);
            const enemyRadius = EnemyTypes.list[enemy.kind].radius;
            if (along > 0 && along < reach && to.sub(way.scale(along)).length() < enemyRadius) {
                hit = enemy;
                radius = enemyRadius;
                reach = along;
            }
        }
        let wasHit = false;
        if (hit !== null) {
            wasHit = true;
            // Each damage level adds 25%
            const damage: i32 = Math.trunc(Weapons.list[this.equippedGun].damage * (4 + this.damageLevel) / 4);
            hit.send(EnemyHit, { damage: damage, by: this.owner });
        }

        View(() => {
            const from = this.position
            const end = from.add(way.scale(wasHit ? reach - radius * (hit?.scale ?? 0.6) : 50))
            tracer(from, end);
            playSound("shoot", from, this.reload < 0.06 ? 0.3 : 0.5);
        });
    }

    /** Buys an upgrade (see price). The match checks everything, whatever the page shows. */
    @command @withOwnership
    buy(item: i32) {
        if (!Waves.shop || item < 0 || item > 2) return;
        const cost = Runner.price(item, this.damageLevel, this.rateLevel);
        if (this.money < cost) return;

        if (item === 0) {
            if (this.hp <= 0 || this.hp >= 100) return;
            this.hp = 100;
        } else if (item === 1) {
            this.damageLevel += 1;
        } else {
            if (this.rateLevel >= 5) return;
            this.rateLevel += 1;
        }
        this.money -= cost;
    }

    /** Switches to a gun. An owned one any time, a new one is bought first, in the shop only. */
    @command @withOwnership
    pickGun(gun: i32) {
        if (gun < 0 || gun >= Weapons.list.length) return;
        if (!this.ownedGuns.includes(gun)) {
            const cost = Weapons.list[gun].price;
            if (!Waves.shop || this.money < cost) return;
            this.money -= cost;
            this.ownedGuns.push(gun);
        }
        this.equippedGun = gun;
    }

    @command @withOwnership
    readyUp() {
        if (Waves.shop) this.readyFor = Waves.wave;
    }

    @on(RunnerHit)
    hurt(hit: RunnerHit) {
        if (this.hp <= 0) return;
        this.hp -= hit.damage;
        if (this.hp <= 0) this.down = 3;
    }

    @on(RunnerPaid)
    paid(share: RunnerPaid) {
        this.money += share.amount;
    }

    @on(RunnerReset)
    reset() {
        this.money = 0;
        this.damageLevel = 0;
        this.rateLevel = 0;
        this.equippedGun = 0;
        this.ownedGuns = [0];
        this.readyFor = 0;
    }

    /** Spawns a runner for each player who joins, unless they came back and still have theirs. */
    @on(Events.PlayerJoined)
    static join(e: Events.PlayerJoined) {
        for (const theirs of Runner.findAll()) {
            if (theirs.owner === e.player) return;
        }
        Runner.joined += 1;
        const at = new Vec3((Runner.joined % 4) * 2 - 3, 0.5, Math.trunc(Runner.joined / 4) * 2);
        Runner.spawn({ position: at, owner: e.player });
    }

    /** Runs every frame on this machine. Hides a downed runner and bobs a moving one. */
    @view
    bob(model: Object3D) {
        model.visible = this.hp > 0;
        const moving = this.velocity.x !== 0 || this.velocity.z !== 0;
        this.stride = moving ? this.stride + 0.3 : 0;
        model.position.y += Math.abs(Math.sin(this.stride)) * 0.15;
    }

    /** Removes a player's runner when they leave. */
    @on(Events.PlayerLeft)
    static leave(e: Events.PlayerLeft) {
        for (const runner of Runner.findAll()) {
            if (runner.owner === e.player) runner.destroy();
        }
    }
}
