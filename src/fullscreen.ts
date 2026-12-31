// Page only: the fullscreen button in the top right corner, shown while the game isn't fullscreen.
const button = document.querySelector<HTMLButtonElement>("#fullscreen")!;
const browserFullscreen = window.matchMedia("(display-mode: fullscreen)");

function update(): void {
  // Safari doesn't have fullscreen
  button.hidden = !document.fullscreenEnabled || document.fullscreenElement !== null || browserFullscreen.matches;
  document.body.classList.toggle("can-fullscreen", !button.hidden);
}

button.addEventListener("click", () => {
  button.blur();
  document.documentElement.requestFullscreen().catch((error) => console.warn("Fullscreen failed", error));
});
document.addEventListener("fullscreenchange", update);
browserFullscreen.addEventListener("change", update);
update();