import { local, Match, MatchEvent, noPlayer, on, simulate, Simulated, Vec3, verified, view, View, type f32, type i32, type PlayerID } from "@purrnet/cheetah";
import { explosionParticles, healParticles } from "./effects.js";
import { Runner, RunnerHit, RunnerPaid } from "./runner.js";
import { Spit } from "./spit.js";
import { Waves } from "./waves.js";

export type EnemyType = {
  name: string;
  hp: i32;
  speed: f32;
  damage: i32;
  /** Money for who killed it. Other players get half. */
  reward: i32;
  /** The first wave it shows up in */
  wave: i32;
  /** How close a shot has to pass to hit it */
  radius: f32;
};

/** The order matters: an enemy's kind is its index here (behaviour below, looks in main.ts). */
export class EnemyTypes extends Simulated {
  static list: EnemyType[] = [
    { name: "Grunt", hp: 40, speed: 3, damage: 10, reward: 10, wave: 1, radius: 0.55 },
    { name: "Sprinter", hp: 20, speed: 6, damage: 8, reward: 15, wave: 3, radius: 0.5 },
    { name: "Interceptor", hp: 80, speed: 4.5, damage: 15, reward: 30, wave: 5, radius: 0.5 },
    { name: "Charger", hp: 100, speed: 3.2, damage: 25, reward: 30, wave: 4, radius: 0.6 },
    { name: "Spitter", hp: 60, speed: 2.5, damage: 12, reward: 25, wave: 6, radius: 0.5 },
    { name: "Bomber", hp: 90, speed: 4, damage: 35, reward: 25, wave: 7, radius: 0.5 },
    { name: "Weaver", hp: 40, speed: 4, damage: 10, reward: 20, wave: 2, radius: 0.6 },
    { name: "Splitter", hp: 120, speed: 2, damage: 20, reward: 30, wave: 8, radius: 0.8 },
    { name: "Healer", hp: 80, speed: 2.5, damage: 0, reward: 40, wave: 9, radius: 0.5 },
    { name: "Blinker", hp: 60, speed: 2.5, damage: 15, reward: 35, wave: 10, radius: 0.5 },
  ];
}

/** A runner's shot hit an enemy. */
export class EnemyHit extends MatchEvent {
  damage: i32 = 0;
  by: PlayerID = noPlayer;
}

/** A healer healed an enemy. */
export class EnemyHealed extends MatchEvent {
  amount: i32 = 0;
}

/** Goes for the nearest living runner. What it does then depends on its kind. Spawned by waves.ts */
export class Enemy extends Simulated {
  kind: i32 = 0;
  hp: i32 = 40;
  /** Its full health, grows with wave. */
  maxHp: i32 = 40;
  attackWait: f32 = 0;
  /** Counts down to the kind's next move. */
  timer: f32 = 0;
  /** 0 normal, 1 winding up (Charger, Bomber), 2 dashing (Charger). */
  state: i32 = 0;
  /** The direction of a Charger's dash. */
  heading = Vec3.zero;
  /** Seconds alive. */
  age: f32 = 0;

  /** Enemies killed since the last restart */
  static killed: i32 = 0;

  /** Kinds health with 10% more for each wave (after first), and 50% more for each player (after first). */
  static hpFor(kind: i32): i32 {
    let players: i32 = 0;
    for (const runner of Runner.findAll()) players += 1;
    return Math.trunc(EnemyTypes.list[kind].hp * (9 + Waves.wave) * (1 + Math.max(players, 1)) / 20);
  }

  @simulate
  chase(): void {
    this.age += Match.deltaTime;
    this.attackWait -= Match.deltaTime;
    this.timer -= Match.deltaTime;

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
    let way = target.position.sub(this.position).normalized();

    if (this.kind === 3) {
      // Charger
      if (this.state === 0) {
        if (nearest > 0.9) this.move(way, speed);
        if (nearest < 8 && this.timer <= 0) {
          this.state = 1;
          this.timer = 0.7;
        }
      } else if (this.state === 1) {
        // Backs up before the dash
        this.move(way.scale(-1), 3);
        if (this.timer <= 0) {
          this.state = 2;
          this.timer = 0.6;
          this.heading = way;
        }
      } else {
        this.move(this.heading, 22);
        if (this.timer <= 0) {
          this.state = 0;
          this.timer = 1.7;
        }
      }
      if (nearest <= 0.9) this.bite(target);
    } else if (this.kind === 4) {
      // Spitter
      if (nearest > 9) this.move(way, speed);
      else if (nearest < 6) this.move(way.scale(-1), speed);
      if (this.timer <= 0 && nearest < 12) {
        this.timer = 2;
        Spit.spawn({ velocity: way.scale(8), damage: EnemyTypes.list[this.kind].damage, position: this.position });
      }
    } else if (this.kind === 5) {
      // Bomber
      if (this.state === 0) {
        // Speeds up the closer to player
        this.move(way, speed + 3 * Math.max(0, 1 - nearest / 10));
        if (nearest < 1.8) {
          this.state = 1;
          this.timer = 0.8;
        }
      } else if (this.timer <= 0) {
        for (const runner of Runner.findAll()) {
          if (runner.position.distance(this.position) < 4) {
            runner.send(RunnerHit, { damage: EnemyTypes.list[this.kind].damage });
          }
        }
        const at = this.position;
        View(() => explosionParticles(at, 4.1));
        this.destroy();
        return;
      } else {
        this.move(way, speed * 0.5);
      }
    } else if (this.kind === 8) {
      // Healer
      if (nearest > 10) this.move(way, speed);
      else if (nearest < 8) this.move(way.scale(-1), speed);
      if (this.timer <= 0) {
        this.timer = 1.5;
        for (const other of Enemy.findAll()) {
          if (other === this || other.hp >= other.maxHp || other.position.distance(this.position) >= 9) continue;
          other.send(EnemyHealed, { amount: Math.trunc(15 * (9 + Waves.wave) / 10)});
          View(() => healParticles(this, other));
        }
      }
    } else {
      // Blinker
      if (this.kind === 9 && this.timer <= 0 && nearest > 3) {
        this.timer = 2.5;
        const angle = Math.random() * Math.PI * 2;
        const offset = new Vec3(Math.cos(angle) * 3, 0, Math.sin(angle) * 3);
        this.position = Runner.keepInside(target.position.add(offset));
        this.snap();
        return;
      }
      if (nearest > 0.9) {
        let goal = target.position;
        // Interceptor
        if (this.kind === 2 && nearest > 2.5) {
          goal = Runner.keepInside(goal.add(target.velocity.scale(Math.min(nearest / speed, 1.5))));
        }
        way = goal.sub(this.position).normalized();
        // Weaver
        if (this.kind === 6) {
          const side = new Vec3(-way.z, 0, way.x);
          way = way.add(side.scale(Math.sin(this.age * 5) * 1.5)).normalized();
        }
        this.move(way, speed);
      } else {
        this.bite(target);
      }
    }

    // Keeps enemies from stacking on top of each other
    for (const other of Enemy.findAll()) {
      if (other === this) continue;
      const away = this.position.sub(other.position);
      const gap = away.length();
      if (gap > 0.001 && gap < 1) this.position = this.position.add(away.scale((1 - gap) * 0.5 / gap));
    }
  }

  /** Moves */
  move(way: Vec3, speed: f32): void {
    this.position = Runner.keepInside(this.position.add(way.scale(speed * Match.deltaTime)));
  }

  /** Contact attack */
  bite(target: Runner): void {
    if (this.attackWait > 0) return;
    this.attackWait = 0.8;
    target.send(RunnerHit, { damage: EnemyTypes.list[this.kind].damage });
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

    // Splitter
    if (this.kind === 7) {
      const hp = Enemy.hpFor(0);
      Enemy.spawn({ kind: 0, hp, maxHp: hp, position: this.position.add(new Vec3(0.7, 0, 0)) });
      Enemy.spawn({ kind: 0, hp, maxHp: hp, position: this.position.add(new Vec3(-0.7, 0, 0)) });
    }

    Enemy.killed += 1;
    this.destroy();
  }

  @on(EnemyHealed)
  heal(healed: EnemyHealed): void {
    if (this.hp > 0) this.hp = Math.min(this.hp + healed.amount, this.maxHp);
  }

  /** Size based off `hp` and `maxHp` */
  @local scale = 1;

  /** Shrinks as the enemy loses health */
  @on(EnemyHit) @local @verified
  shrink() {
    this.scale = 0.6 + 0.4 * this.hp / this.maxHp;
  }

  /** Rescales the enemy, and resizes while fusing */
  @view
  throb(model: { scale: { setScalar(size: number): unknown } }) {
    const throb = this.kind === 5 && this.state === 1 ? (1 + 0.25 * Math.sin(this.age * 30)) : 1;
    model.scale.setScalar(this.scale * throb);
  }
}
