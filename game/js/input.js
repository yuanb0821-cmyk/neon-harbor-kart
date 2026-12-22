// Neon Harbor Kart — keyboard and mouse input.
// Keys drive; holding the mouse on a side steers toward it, a click
// (or Space / E) fires the held item.
export class Input {
  constructor(canvas, onItem, onPause, onMute, onStart) {
    this.keys = new Set();
    this.mouseSteer = 0;
    this.mouseDown = false;
    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === "Space" || e.code === "KeyE") onItem();
      if (e.code === "KeyP" || e.code === "Escape") onPause();
      if (e.code === "KeyM") onMute();
      if (e.code === "Enter") onStart();
      if (e.code === "KeyF") {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.();
      }
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    canvas.addEventListener("pointerdown", (e) => {
      this.mouseDown = true;
      this.updateMouse(canvas, e);
      onItem();
    });
    canvas.addEventListener("pointermove", (e) => { if (this.mouseDown) this.updateMouse(canvas, e); });
    window.addEventListener("pointerup", () => { this.mouseDown = false; this.mouseSteer = 0; });
  }

  updateMouse(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    this.mouseSteer = Math.max(-1, Math.min(1, (x - 0.5) * 2.4));
  }

  get accelerate() { return this.keys.has("KeyW") || this.keys.has("ArrowUp"); }
  get brake() { return this.keys.has("KeyS") || this.keys.has("ArrowDown"); }
  get drift() { return this.keys.has("ShiftLeft") || this.keys.has("ShiftRight"); }
  get steer() {
    let s = 0;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) s -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) s += 1;
    if (s === 0 && this.mouseDown) s = this.mouseSteer;
    return s;
  }
}
