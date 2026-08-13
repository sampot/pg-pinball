const ctx = { _ctx: null, get context() { return this._ctx; } };

export class PinballAudio {
  constructor() {
    this.ctx = null;
    this.muted = true; // default muted to respect user gesture on load
    try {
      if (typeof window !== "undefined") {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtor();
      }
    } catch (_) {}
  }

  _ensure() {
    if (!this.ctx) return null;
    if (typeof this.ctx.resume === "function") {
      try { this.ctx.resume(); } catch (_) {}
    }
    return this.ctx;
  }

  toggle() {
    this.muted = !this.muted;
    return this.muted;
  }

  _beep(freq, duration = 0.12, type = "sine", gain = 0.15) {
    if (this.muted || !this._ensure()) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, 0);
    g.gain.exponentialRampToValueAtTime(0.001, duration + 0.1);
    osc.connect(g).connect(this.ctx.destination);
    osc.start();
    setTimeout(() => osc.stop(), (duration + 0.2) * 1000);
  }

  launch() { this._beep(440, 0.15, "triangle", 0.18); }
  bumper() { this._beep(220, 0.08, "square", 0.22); }
  peg() { this._beep(330, 0.06, "sine", 0.14); }
  flipper() { this._beep(180, 0.07, "triangle", 0.16); }
  loseBall() { this._beep(120, 0.5, "sawtooth", 0.25); }
}

export const audio = new PinballAudio();
