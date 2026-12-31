// Page only: the shop panel. The match (runner.ts) decides what a purchase does.
import { Runner } from "./runner.js";
import { Waves } from "./waves.js";

const panel = document.querySelector<HTMLDivElement>("#shop")!;
const title = document.querySelector<HTMLHeadingElement>("#shop-title")!;
const items = [...panel.querySelectorAll<HTMLButtonElement>("[data-item]")];
const ready = document.querySelector<HTMLButtonElement>("#ready")!;

let me: Runner | undefined;

for (const button of items) {
  button.addEventListener("click", () => me?.buy(Number(button.dataset.item)));
}
ready.addEventListener("click", () => me?.readyUp());

/** Shows, hides and refreshes the panel. Called every frame. */
export function updateShop(mine: Runner | undefined, runners: Runner[]): void {
  me = mine;
  panel.hidden = !Waves.shop || !mine;
  if (panel.hidden || !mine) return;

  title.textContent = `Shop · $${mine.money} · ${Math.ceil(Waves.breakLeft)} s`;

  items.forEach((button, item) => {
    const cost = Runner.price(item, mine.damageLevel, mine.rateLevel);
    const soldOut = (item === 2 && mine.rateLevel >= 5) || (item === 3 && mine.equippedGun === 1);
    const useless = item === 0 && (mine.hp <= 0 || mine.hp >= 100);
    button.querySelector("span")!.textContent = soldOut ? "owned" : `$${cost}`;
    button.disabled = soldOut || useless || mine.money < cost;
  });

  const count = runners.filter((runner) => runner.readyFor === Waves.wave).length;
  ready.textContent = `Ready (${count}/${runners.length})`;
  ready.disabled = mine.readyFor === Waves.wave;
}
