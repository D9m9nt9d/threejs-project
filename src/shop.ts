// Page only: the shop panel and gun keys. The match (runner.ts) decides what a purchase does.
import { Runner } from "./runner.js";
import { Waves } from "./waves.js";
import { Weapons } from "./weapons.js";

const panel = document.querySelector<HTMLDivElement>("#shop")!;
const title = document.querySelector<HTMLHeadingElement>("#shop-title")!;
const upgrades = [...panel.querySelectorAll<HTMLButtonElement>("[data-item]")];
const gunList = document.querySelector<HTMLElement>("#shop-guns")!;
const ready = document.querySelector<HTMLButtonElement>("#ready")!;

let me: Runner | undefined;
let guns: HTMLButtonElement[] = [];

for (const button of upgrades) {
  button.addEventListener("click", () => me?.buy(Number(button.dataset.item)));
}
ready.addEventListener("click", () => me?.readyUp());

// Number keys switch between the guns you own
window.addEventListener("keydown", (event) => {
  const gun = Number(event.key) - 1;
  if (!event.repeat && me?.ownedGuns.includes(gun)) me.pickGun(gun);
});

/** One button per gun in Weapons.list, so a new gun shows up by itself. */
function buildGuns(): void {
  guns = Weapons.list.map((gun, index) => {
    const button = document.createElement("button");
    button.append(`${index + 1}. ${gun.name} `, document.createElement("span"));
    button.addEventListener("click", () => me?.pickGun(index));
    gunList.append(button);
    return button;
  });
}

/** Shows, hides and refreshes the panel. Called every frame. */
export function updateShop(mine: Runner | undefined, runners: Runner[]): void {
  me = mine;
  panel.hidden = !Waves.shop || !mine;
  if (panel.hidden || !mine) return;
  if (guns.length === 0) buildGuns();

  title.textContent = `Shop · $${mine.money} · ${Math.ceil(Waves.breakLeft)} s`;

  upgrades.forEach((button, item) => {
    const cost = Runner.price(item, mine.damageLevel, mine.rateLevel);
    const maxed = item === 2 && mine.rateLevel >= 5;
    const useless = item === 0 && (mine.hp <= 0 || mine.hp >= 100);
    button.querySelector("span")!.textContent = maxed ? "maxed" : `$${cost}`;
    button.disabled = maxed || useless || mine.money < cost;
  });

  guns.forEach((button, index) => {
    const owned = mine.ownedGuns.includes(index);
    const equipped = mine.equippedGun === index;
    const cost = Weapons.list[index].price;
    button.querySelector("span")!.textContent = equipped ? "equipped" : owned ? "equip" : `$${cost}`;
    button.disabled = equipped || (!owned && mine.money < cost);
  });

  const count = runners.filter((runner) => runner.readyFor === Waves.wave).length;
  ready.textContent = `Ready (${count}/${runners.length})`;
  ready.disabled = mine.readyFor === Waves.wave;
}
