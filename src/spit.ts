import { Match, simulate, Simulated, Vec3, type f32, type i32 } from "@purrnet/cheetah";
import { Runner, RunnerHit } from "./runner.js";

/** Spitter's shot */
export class Spit extends Simulated {
    velocity = Vec3.zero;
    damage: i32 = 0;
    life: f32 = 2.5;

    @simulate
    fly(): void {
        this.position = this.position.add(this.velocity.scale(Match.deltaTime));
        this.life -= Match.deltaTime;

        for (const runner of Runner.findAll()) {
            if (runner.hp > 0 && runner.position.distance(this.position) < 0.6) {
                runner.send(RunnerHit, { damage: this.damage });
                this.destroy();
                return;
            }
        }
        if (this.life <= 0) this.destroy();
    }
}
