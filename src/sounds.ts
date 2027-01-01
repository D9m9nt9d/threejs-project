// Page only: sound effects and the mute button. Web Audio, so many can overlap.

const FILES = {
  click: "sounds/ui-click.mp3",
  invite: "sounds/invite.mp3",
  shoot: "sounds/shoot.mp3",
};
type Name = keyof typeof FILES;

/** The most copies of a sound playing at once. Sounds not listed have no cap. */
const MAX_AT_ONCE: Partial<Record<Name, number>> = { shoot: 50 };

const context = new AudioContext();
const master = context.createGain();
master.connect(context.destination);

const buffers: Partial<Record<Name, AudioBuffer>> = {};
const playing: Partial<Record<Name, number>> = { };

for (const name of Object.keys(FILES) as Name[]) {
  playing[name] = 0;
  fetch(FILES[name])
    .then((response) => response.arrayBuffer())
    .then((data) => context.decodeAudioData(data))
    .then((buffer) => { buffers[name] = buffer; })
    .catch((error) => console.warn(`Could not load ${FILES[name]}`, error));
}

// Untill the player interacts no audio
for (const type of ["pointerdown", "pointerup", "touchend", "keydown"]) {
  window.addEventListener(type, () => { if (context.state !== "running") void context.resume(); }, true);
}

/** Where the player hears from */
const ear = { x: 0, z: 0 };
export function setListener(at: { x: number; z: number }): void {
  ear.x = at.x;
  ear.z = at.z;
}

/** Plays a sound. */
export function playSound(name: Name, at?: { x: number; z: number }, volume = 1): void {
  const buffer = buffers[name];
  if (!buffer || context.state !== "running") return;
  if (playing[name]! >= (MAX_AT_ONCE[name] ?? Infinity)) return;

  const distance = at ? Math.hypot(at.x - ear.x, at.z - ear.z) : 0;
  const gain = context.createGain();
  gain.gain.value = volume / (1 + distance / 6);
  gain.connect(master);

  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(gain);
  playing[name]! += 1;
  source.onended = () => {
    playing[name]! -= 1;
    gain.disconnect();
  };
  source.start();
}

// Sound on buttons click
document.addEventListener("click", (event) => {
  if ((event.target as Element).closest("button")) playSound("click", undefined, 0.2);
}, true);

// Mute, stored in ls
const button = document.querySelector<HTMLButtonElement>("#mute")!;
let muted = false;
try { muted = localStorage.getItem("muted") === "1"; } catch { /* storage is blocked */ }

function showMuted(): void {
  master.gain.value = muted ? 0 : 1;
  button.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
  button.title = muted ? "Unmute" : "Mute";
  button.setAttribute("aria-label", button.title);
}

button.addEventListener("click", () => {
  button.blur();
  muted = !muted;
  try { localStorage.setItem("muted", muted ? "1" : "0"); } catch { /* storage is blocked */ }
  showMuted();
});
showMuted();
