// ============================================================
// Synthesised soundscape — no audio assets, pure WebAudio.
// ============================================================
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.ambient = null;
    this.mood = 'title';
    this.noiseBuf = null;
    this.lastHit = 0;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.5 : 0;
      this.master.connect(this.ctx.destination);
      // noise buffer
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this._buildAmbient();
    } catch { this.ctx = null; }
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.08);
  }

  setMood(mood) {
    this.mood = mood;
    if (!this.ambient || !this.ctx) return;
    const t = this.ctx.currentTime;
    const g = mood === 'title' ? 0.22 : mood === 'create' ? 0.14 : mood === 'death' ? 0.1 : 0.1;
    this.ambient.gain.gain.setTargetAtTime(g, t, 0.8);
    if (this.ambient.filter) {
      const f = mood === 'death' ? 180 : mood === 'title' ? 340 : 260;
      this.ambient.filter.frequency.setTargetAtTime(f, t, 0.8);
    }
  }

  _buildAmbient() {
    const c = this.ctx, t = c.currentTime;
    const gain = c.createGain(); gain.gain.value = 0.0001;
    const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 320; filter.Q.value = 2;
    filter.connect(gain); gain.connect(this.master);

    // low drone
    const specs = [[55, 'sine', 0.24], [82.4, 'triangle', 0.09], [110, 'sine', 0.06], [164.8, 'sine', 0.03]];
    for (const [f, type, v] of specs) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f;
      const g = c.createGain(); g.gain.value = v;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.06 + Math.random() * 0.05;
      const lg = c.createGain(); lg.gain.value = v * 0.35;
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(filter);
      o.start(t); lfo.start(t);
    }

    // wind
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 420; nf.Q.value = 0.7;
    const ng = c.createGain(); ng.gain.value = 0.05;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.09;
    const lfoG = c.createGain(); lfoG.gain.value = 190;
    lfo.connect(lfoG); lfoG.connect(nf.frequency);
    src.connect(nf); nf.connect(ng); ng.connect(gain);
    src.start(t); lfo.start(t);

    // heartbeat pulse layer (very quiet)
    const pulse = c.createOscillator(); pulse.type = 'sine'; pulse.frequency.value = 44;
    const pg = c.createGain(); pg.gain.value = 0.0001;
    const plfo = c.createOscillator(); plfo.type = 'sawtooth'; plfo.frequency.value = 0.85;
    const plg = c.createGain(); plg.gain.value = 0.045;
    plfo.connect(plg); plg.connect(pg.gain);
    pulse.connect(pg); pg.connect(filter);
    pulse.start(t); plfo.start(t);

    this.ambient = { gain, filter };
    this.setMood(this.mood);
  }

  _env(g, t, a, d, peak) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  _tone(freq, type, dur, vol, slideTo = null, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = c.createGain(); this._env(g, t, 0.008, dur, vol);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.06);
  }

  _noise(dur, vol, freq, q = 1, type = 'bandpass', slideTo = null, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const c = this.ctx, t = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
    const g = c.createGain(); this._env(g, t, 0.006, dur, vol);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + 0.06);
  }

  sfx(name, opt = {}) {
    if (!this.ctx || !this.enabled) return;
    const p = opt.pitch || 1;
    switch (name) {
      case 'swing': this._noise(0.16, 0.16, 1500 * p, 1.2, 'bandpass', 420, 0); this._tone(280 * p, 'triangle', 0.1, 0.04, 160); break;
      case 'hit': {
        const now = performance.now(); if (now - this.lastHit < 35) return; this.lastHit = now;
        this._noise(0.1, 0.3, 900, 0.8, 'bandpass', 220); this._tone(140 * p, 'sine', 0.13, 0.22, 60); break;
      }
      case 'heavy': this._noise(0.3, 0.4, 380, 0.7, 'lowpass', 80); this._tone(82, 'sine', 0.3, 0.3, 36); break;
      case 'hurt': this._tone(210, 'sawtooth', 0.22, 0.12, 70); this._noise(0.16, 0.2, 500, 0.8); break;
      case 'dodge': this._noise(0.22, 0.15, 2400, 1.8, 'bandpass', 640); break;
      case 'magic': this._tone(540 * p, 'sine', 0.28, 0.1, 1180 * p); this._tone(810 * p, 'triangle', 0.2, 0.05, 1620 * p, 0.03); break;
      case 'secret': this._tone(110, 'sawtooth', 0.6, 0.16, 48); this._tone(440, 'sine', 0.5, 0.1, 90, 0.04); this._noise(0.5, 0.24, 900, 1.4, 'bandpass', 120); break;
      case 'breath': this._noise(0.34, 0.28, 240 * p, 1.1, 'bandpass', 1900 * p); this._tone(196 * p, 'triangle', 0.3, 0.09, 392 * p); break;
      case 'pickup': this._tone(660, 'sine', 0.1, 0.07, 880); this._tone(990, 'sine', 0.12, 0.05, 1320, 0.06); break;
      case 'coin': this._tone(1180, 'triangle', 0.08, 0.06, 1500); this._tone(1620, 'triangle', 0.12, 0.05, 1900, 0.05); break;
      case 'harvest': this._noise(0.5, 0.18, 420, 0.9, 'bandpass', 1200); this._tone(110, 'triangle', 0.4, 0.07, 70); break;
      case 'flask': this._tone(330, 'sine', 0.16, 0.09, 560); this._tone(660, 'sine', 0.3, 0.06, 880, 0.1); break;
      case 'levelup': [392, 523, 659, 784].forEach((f, i) => this._tone(f, 'triangle', 0.55, 0.08, f * 1.01, i * 0.09)); break;
      case 'ui': this._tone(520, 'sine', 0.06, 0.045, 600); break;
      case 'open': this._tone(220, 'sine', 0.3, 0.06, 300); this._noise(0.24, 0.06, 900, 0.7); break;
      case 'error': this._tone(140, 'square', 0.12, 0.05, 110); break;
      case 'tame': [392, 494, 587, 784].forEach((f, i) => this._tone(f, 'sine', 0.4, 0.065, f, i * 0.08)); break;
      case 'roar': this._tone(68, 'sawtooth', 0.9, 0.22, 38); this._noise(0.9, 0.28, 220, 0.8, 'lowpass', 70); break;
      case 'bossdeath': this._tone(92, 'sawtooth', 1.5, 0.22, 28); this._noise(1.4, 0.34, 360, 0.7, 'lowpass', 60); this._tone(47, 'sine', 1.8, 0.25, 24, 0.2); break;
      case 'death': this._tone(196, 'sine', 1.6, 0.14, 49); this._tone(147, 'triangle', 1.8, 0.1, 36.7, 0.1); this._noise(1.2, 0.2, 300, 0.8, 'lowpass', 60, 0.1); break;
      case 'grimoire': this._tone(110, 'sawtooth', 1.1, 0.1, 82); this._tone(523, 'sine', 0.9, 0.05, 392, 0.15); this._noise(0.8, 0.1, 1300, 1.6, 'bandpass', 300); break;
      case 'event': this._tone(73, 'sawtooth', 1.2, 0.14, 55); this._tone(110, 'sine', 1.2, 0.09, 82, 0.15); break;
      default: break;
    }
  }
}

export const sound = new SoundEngine();
