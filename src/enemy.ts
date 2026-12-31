import { Match, MatchEvent, noPlayer, on, simulate, Simulated, Vec3, view, type f32, type i32, type PlayerID } from "@purrnet/cheetah";
import { Runner, RunnerHit, RunnerPaid } from "./runner.js";

export type EnemyType = {
    name: string;
    hp: i32;
    speed: f32;
    damage: i32;
    /** Money for who killed it. Other players get half. */
    reward: i32;
    /** Heads for where you're going */
    leads: boolean;
};

export class EnemyTypes extends Simulated {
    static list: EnemyType[] = [
        { name: "Grunt", hp: 40, speed: 3, damage: 10, reward: 10, leads: false },
        { name: "Sprinter", hp: 20, speed: 6, damage: 8, reward: 15, leads: false },
        // Cuts you off when you try to circle
        { name: "Interceptor", hp: 80, speed: 4.5, damage: 15, reward: 30, leads: true },
    ];
}

/** A runner's shot hit an enemy. */
export class EnemyHit extends MatchEvent {
    damage: i32 = 0;
    by: PlayerID = noPlayer;
}

/** Goes for the nearest living runner and hurts it on contact. Spawned by waves.ts */
export class Enemy extends Simulated {
    kind: i32 = 0;
    hp: i32 = 40;
    attackWait: f32 = 0;

    /** Enemies killed since the last restart */
    static killed: i32 = 0;

    @simulate 
    chase(): void {
        this.attackWait -= Match.deltaTime;

        let target: Runner | null = null;
        let nearest = 1000;
        for (const runner of Runner.findAll()) {
            const distance = runner.position.distance(this.position);
            if (runner.hp > 0 && distance < nearest) {
                nearest = distance;
                target = runner;
            }
        }
        if (target === null) return;

        const speed = EnemyTypes.list[this.kind].speed;
        if (nearest > 0.9) {
            let goal = target.position;
            // Up close it goes straight for the runner
            if (EnemyTypes.list[this.kind].leads && nearest > 2.5) {
                goal = Runner.keepInside(goal.add(target.velocity.scale(Math.min(nearest / speed, 1.5))));
            }
            const way = goal.sub(this.position).normalized();
            this.position = this.position.add(way.scale(speed * Match.deltaTime));
        } else if (this.attackWait <= 0) {
            this.attackWait = 0.8;
            target.send(RunnerHit, { damage: EnemyTypes.list[this.kind].damage });
        }

        // Keeps enemies from stacking on top of each other
        for (const other of Enemy.findAll()) {
            if (other === this) continue;
            const away = this.position.sub(other.position);
            const gap = away.length();
            if (gap > 0.001 && gap < 1) this.position = this.position.add(away.scale((1 - gap) * 0.5 / gap));
        }
    }

    @on(EnemyHit)
    hurt(hit: EnemyHit): void {
        if (this.hp <= 0) return;

        const done: i32 = Math.min(hit.damage, this.hp);
        this.hp -= done;
        if (this.hp > 0) return;

        const attacker = hit.by;
        const reward = EnemyTypes.list[this.kind].reward;
        for (const runner of Runner.findAll()) {
            runner.send(RunnerPaid, { amount: runner.owner === attacker ? reward : Math.trunc(reward / 2) });
        }

        Enemy.killed += 1;
        this.destroy();
    }

    /** Shrinks as the enemy loses health */
    @view 
    shrink(model: { scale: { setScalar(size: number): unknown } }) {
        model.scale.setScalar(0.6 + 0.4 * this.hp / EnemyTypes.list[this.kind].hp);
    }
}
