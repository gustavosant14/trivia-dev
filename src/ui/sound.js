// Música y efectos sintetizados con WebAudio (sin archivos de audio).
// Los navegadores solo dejan sonar audio después de una interacción: `unlock()` se llama en cada clic.
import { readJSON, writeJSON } from "../platform/storage.js";

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

export const sound = {
  ctx: null,
  out: null,
  musicBus: null,
  musicVolume: readJSON("vol", 50),
  musicOn: readJSON("music", false),
  sfxOn: readJSON("sfx", true),
  /** Fase actual del juego: durante las preguntas la música se calla para dejar sonar el reloj. */
  phase: "lobby",
  step: 0,
  nextAt: 0,
  loop: null,

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.55;
      this.out.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVolume / 100;
      this.musicBus.connect(this.out);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    if (this.musicOn && !this.loop) this.startLoop();
  },

  tone(freq, dur, { type = "sine", vol = 0.2, at = 0, to = null, bus = null } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(bus || this.out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  /** @param {"pick"|"tick"|"tickHi"|"buzz"|"ok"|"bad"|"start"|"fanfare"|"join"} name */
  play(name) {
    if (!this.sfxOn || !this.ctx) return;
    const T = (f, d, o) => this.tone(f, d, o);
    switch (name) {
      case "pick":
        T(520, 0.18, { type: "square", vol: 0.08, to: 1040 });
        T(1040, 0.12, { type: "triangle", vol: 0.1, at: 0.15 });
        break;
      case "tick":
        T(880, 0.06, { vol: 0.12 });
        break;
      case "tickHi":
        T(1320, 0.08, { type: "triangle", vol: 0.18 });
        break;
      case "buzz":
        T(160, 0.35, { type: "sawtooth", vol: 0.08 });
        break;
      case "ok":
        [523, 659, 784, 1047].forEach((f, i) => T(f, 0.3, { type: "triangle", vol: 0.18, at: i * 0.08 }));
        break;
      case "bad":
        T(240, 0.45, { type: "sawtooth", vol: 0.1, to: 110 });
        T(226, 0.45, { type: "sawtooth", vol: 0.08, to: 104 });
        break;
      case "start":
        [392, 523, 659].forEach((f, i) => T(f, 0.22, { type: "square", vol: 0.07, at: i * 0.1 }));
        break;
      case "join":
        T(660, 0.1, { type: "triangle", vol: 0.08 });
        T(990, 0.14, { type: "triangle", vol: 0.08, at: 0.08 });
        break;
      case "fanfare":
        [
          [523, 0],
          [523, 0.14],
          [523, 0.28],
          [698, 0.42],
          [880, 0.62],
          [1047, 0.82],
        ].forEach(([f, at], i) => T(f, i === 5 ? 0.9 : 0.16, { type: "square", vol: 0.08, at }));
        break;
    }
  },

  /** Loop de fondo tipo concurso: I–vi–IV–V a 116 bpm. */
  startLoop() {
    if (!this.ctx || this.loop) return;
    const stepDur = 60 / 116 / 2;
    const chords = [
      [48, false],
      [45, true],
      [41, false],
      [43, false],
    ];
    this.nextAt = this.ctx.currentTime + 0.05;
    this.loop = setInterval(() => {
      while (this.nextAt < this.ctx.currentTime + 0.2) {
        const at = this.nextAt - this.ctx.currentTime;
        const i = this.step % 8;
        const [root, minor] = chords[Math.floor(this.step / 8) % 4];
        if (this.phase !== "question") {
          const third = minor ? 3 : 4;
          const arp = [0, third, 7, 12, 7, third, 12, 7];
          this.tone(midi(root + 24 + arp[i]), stepDur * 0.9, { type: "triangle", vol: 0.035, at, bus: this.musicBus });
          if (i % 4 === 0 || i === 3 || i === 6)
            this.tone(midi(root), stepDur * 1.6, { type: "sine", vol: 0.09, at, bus: this.musicBus });
          if (i % 2 === 1) this.tone(6000, 0.03, { type: "square", vol: 0.008, at, bus: this.musicBus });
        }
        this.nextAt += stepDur;
        this.step += 1;
      }
    }, 60);
  },

  stopLoop() {
    clearInterval(this.loop);
    this.loop = null;
  },

  setMusic(on) {
    this.musicOn = on;
    writeJSON("music", on);
    if (on) this.unlock();
    else this.stopLoop();
  },

  setVolume(v) {
    this.musicVolume = v;
    writeJSON("vol", v);
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(v / 100, this.ctx.currentTime, 0.05);
  },

  setSfx(on) {
    this.sfxOn = on;
    writeJSON("sfx", on);
  },
};
