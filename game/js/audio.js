// Neon Harbor Kart — synthesized sound: engine hum that follows speed,
// pickup chimes, drift sizzle, and a little sunset synth loop. No files.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.noteIndex = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineSub = this.ctx.createOscillator();
    this.engineSub.type = "square";
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineSub.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
    this.engineSub.start();
  }

  setEngine(speedRatio, drifting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 165 + (drifting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.045 + speedRatio * 0.05, t, 0.08);
  }

  tone(freq, dur, type = "sine", gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  pickup() { this.tone(880, 0.12, "triangle", 0.2); this.tone(1318, 0.18, "triangle", 0.2, null, 0.07); }
  boost() { this.tone(320, 0.45, "sawtooth", 0.12, 980); }
  driftBoost(tier) { this.tone(500 + tier * 220, 0.4, "square", 0.1, 1400 + tier * 300); }
  hit() { this.tone(220, 0.35, "square", 0.18, 70); }
  shieldPop() { this.tone(1200, 0.2, "sine", 0.18, 500); }
  orbLaunch() { this.tone(600, 0.3, "sine", 0.14, 1600); }
  bump() { this.tone(140, 0.15, "triangle", 0.2, 80); }
  count(final) { this.tone(final ? 1046 : 523, final ? 0.5 : 0.22, "square", 0.16); }
  lap() { this.tone(784, 0.14, "triangle", 0.18); this.tone(1046, 0.22, "triangle", 0.18, null, 0.1); }
  finish(win) {
    const notes = win ? [523, 659, 784, 1046, 1318] : [392, 440, 523, 659];
    notes.forEach((n, i) => this.tone(n, 0.34, "triangle", 0.2, null, i * 0.13));
  }

  // A lazy four-chord synth loop under the race.
  updateMusic(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.42;
    const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]];
    const chord = chords[Math.floor(this.noteIndex / 4) % 4];
    const note = chord[this.noteIndex % 3] * 2;
    this.tone(note, 0.38, "triangle", 0.045);
    if (this.noteIndex % 4 === 0) this.tone(chord[0] / 2, 1.6, "sine", 0.07);
    this.noteIndex++;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
