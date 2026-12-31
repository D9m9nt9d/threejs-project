import { Input, Vec2, type Devices } from "@purrnet/cheetah";

/** A player's input each tick:
 * WASD or arrows to move,
 * mouse to aim,
 * left button to shoot.
 * On touch screens the page fills it from the joysticks instead (touch.ts). */
export class Controls extends Input {
    move = Vec2.zero;
    aim = Vec2.zero;
    fire = false;
    touch = false;

    sample(devices: Devices) {
        // Keep what the joysticks set
        if (this.touch) return;

        const k = devices.keyboard;
        const x = (k.d.pressed || k.rightArrow.pressed ? 1 : 0) - (k.a.pressed || k.leftArrow.pressed ? 1 : 0);
        const y = (k.w.pressed || k.upArrow.pressed ? 1 : 0) - (k.s.pressed || k.downArrow.pressed ? 1 : 0);
        this.move = new Vec2(x, y);

        // The point under the mouse same height as the runners
        const point = devices.camera.pointerRay().pointAtHeight(0.5);
        if (point) this.aim = new Vec2(point.x, point.z);
        this.fire = devices.mouse.left.pressed;
    }
}