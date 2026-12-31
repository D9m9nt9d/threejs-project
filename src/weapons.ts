import { Simulated, type f32, type i32 } from "@purrnet/cheetah";

export type Gun = {
    name: string;
    /** Seconds between shots. Lower equals faster firerate */
    fireDelay: f32;
    damage: i32;
    /** Price in the shop. The first gun is free and everyone starts with it */
    price: i32;
};

/** Gun types. A runner's equippedGun is an index into this list */
export class Weapons extends Simulated {
    static list: Gun[] = [
        { name: "Pistol", fireDelay: 0.5, damage: 20, price: 0 },
        { name: "Rifle", fireDelay: 0.25, damage: 20, price: 150 },
        // Test guns
        { name: "SMG", fireDelay: 0.12, damage: 8, price: 100 },
        { name: "Sniper", fireDelay: 1.2, damage: 80, price: 200 },
        { name: "MEGA MACHINE GUN", fireDelay: 0.01, damage: 5, price: 500 },
    ];
}
