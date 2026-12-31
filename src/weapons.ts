import { Simulated, type f32, type i32 } from "@purrnet/cheetah";

export type Gun = {
    name: string;
    /** Seconds between shots. Lower equals faster firerate */
    fireDelay: f32;
    damage: i32;
};

/** Gun types. A runner's equippedGun is an index into this list */
export class Weapons extends Simulated {
    static list: Gun[] = [
        { name: "Pistol", fireDelay: 0.5, damage: 20 },
        { name: "Rifle", fireDelay: 0.25, damage: 20 },
    ];
}
