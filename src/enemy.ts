import { Match, simulate, Simulated, Vec3, view, type f32, type i32 } from "@purrnet/cheetah";
import { Runner } from "./runner.js";

export type EnemyType = {
    name: string;
    hp: i32;
    speed: f32;
    damage: i32;
    /** Heads for where you're going */
    leads: boolean;
};

export class EnemyTypes extends Simulated {
    static list: EnemyType[] = [
        { name: "Grunt", hp: 40, speed: 3, damage: 10, leads: false },
        { name: "Sprinter", hp: 20, speed: 6, damage: 8, leads: false },
        // Cuts you off when you try to circle
        { name: "Interceptor", hp: 80, speed: 4.5, damage: 15, leads: true },
    ];
}

/** Goes for the nearest living runner and hurts it on contact. Spawned by waves.ts */
export class Enemy extends Simulated {
    kind: i32 = 0;
    hp: i32 = 40;
    attackWait: f32 = 0;

    /** Enemies killed since the last restart */
    static killed: i32 = 0;

    @simulate chase() {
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
            target.hurt(EnemyTypes.list[this.kind].damage);
        }

        // Keeps enemies from stacking on top of each other
        for (const other of Enemy.findAll()) {
            if (other === this) continue;
            const away = this.position.sub(other.position);
            const gap = away.length();
            if (gap > 0.001 && gap < 1) this.position = this.position.add(away.scale((1 - gap) * 0.5 / gap));
        }
    }

    hurt(damage: i32): void {
        if (this.hp <= 0) return;
        this.hp -= damage;
        if (this.hp <= 0) {
            Enemy.killed += 1;
            this.destroy();
        }
    }

    /** Shrinks as the enemy loses health */
    @view shrink(model: { scale: { setScalar(size: number): unknown } }) {
        model.scale.setScalar(0.6 + 0.4 * this.hp / EnemyTypes.list[this.kind].hp);
    }
}
