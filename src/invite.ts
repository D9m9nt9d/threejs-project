// The Invite button. A press opens this match to others and copies a link that joins it. It works with any renderer, so
// keep it when you replace the starter's game. Call addInvite(sim) once the game has loaded.
import { Session, type Simulation } from "@purrnet/cheetah";
import { playSound } from "./sounds.js";

/** The room's code, once the match is open. */
async function opened(): Promise<string> {
  if (Session.room) return Session.room;
  const result = await Session.open();
  if (!result.ok) throw new Error(result.message || "The room could not be opened.");
  playSound("invite");
  return result.room;
}

/** This page's address with the room in it: whoever opens it joins, with no code of the page's for it. */
const linkTo = (room: string) => `${location.origin}${location.pathname.replace(/\/index\.html$/, "/")}?join=${encodeURIComponent(room)}`;

const button = document.querySelector<HTMLButtonElement>("#invite")!;
const said = document.querySelector<HTMLOutputElement>("#invite-output")!;

let timeoutId: number | null = null;

/** Adds the button to the page. */
export function addInvite(sim: Pick<Simulation, "status">): () => void {
  button.addEventListener("click", async () => {
    button.blur(); // The game's keys (Space, Enter) are not to press it again
    button.disabled = true;
    said.textContent = "Opening a room...";
    const link = opened().then(linkTo);
    // Given to the clipboard as a promise: a browser lets a page copy only as part of the click, not seconds after it
    const copied = navigator.clipboard?.write([new ClipboardItem({ "text/plain": link })]).then(() => true, () => false) ?? Promise.resolve(false);
    try {
      const address = await link;
      const here = /^(localhost|127\.|\[::1\])/.test(location.hostname) ? " It works on this computer only: npm run share makes one for everybody." : "";
      said.textContent = `${await copied ? "Link copied" : "Send this link"}: ${address}${here}`;
    } catch (error) {
      said.textContent = error instanceof Error ? error.message : String(error);
    }
    button.disabled = false;
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => said.textContent = "", 10000);
  });

  // The room of an old invite is gone, or this player left: the reason is shown, and one with no match left gets their own
  const heard = Session.onDisconnected(({ message }) => {
    said.textContent = `${message || "You left the room."} You're now playing alone.`;
    if (sim.status.state === "offline") Session.start();
  });
  return () => heard();
}
