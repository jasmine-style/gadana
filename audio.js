// audio.js — all sound is generated at runtime (no audio files).
export class AudioEngine {
  constructor() {
    this.ready = false;
    this.vol = 0.9;
    this.enabled = true;
    this._hbT = 0;
  }

  init() {
    if (this.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.vol;
    this.master.connect(ctx.destination);

    // noise buffer
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;

    // wind
    const wind = ctx.createBufferSource();
    wind.buffer = buf; wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.7;
    const wg = ctx.createGain(); wg.gain.value = 0.045;
    wind.connect(wf); wf.connect(wg); wg.connect(this.master);
    wind.start();
    this.windFilter = wf;

    // low drone
    const droneGain = ctx.createGain(); droneGain.gain.value = 0.075;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240;
    lp.connect(droneGain); droneGain.connect(this.master);
    [46, 69, 92.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'sawtooth';
      o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = i === 0 ? 1 : 0.22;
      o.connect(g); g.connect(lp); o.start();
    });
    this.droneGain = droneGain;

    // slow LFO on the wind
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoG = ctx.createGain(); lfoG.gain.value = 180;
    lfo.connect(lfoG); lfoG.connect(wf.frequency); lfo.start();

    this.ready = true;
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  setMuted(m) { if (this.master) this.master.gain.value = m ? 0 : this.vol; }

  _now() { return this.ctx.currentTime; }

  _noiseBurst(dur, freq, q, gain, type = 'bandpass') {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    s.playbackRate.value = 1;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 1.2, dur + 0.05);
  }

  _tone(freq, dur, gain, type = 'sine', slideTo = null) {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  footstep(kind = 'walk') {
    const g = kind === 'run' ? 0.16 : kind === 'crouch' ? 0.045 : 0.09;
    this._noiseBurst(0.13, kind === 'run' ? 900 : 620, 1.1, g);
    this._tone(70, 0.09, g * 0.6, 'sine');
  }

  door() {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(120, t);
    o.frequency.linearRampToValueAtTime(70, t + 0.9);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 1.05);
    this._noiseBurst(0.4, 1400, 2, 0.05);
  }

  locked() {
    this._tone(180, 0.09, 0.09, 'square');
    this._tone(120, 0.14, 0.08, 'square');
  }

  pickup() {
    this._tone(660, 0.12, 0.07, 'triangle');
    setTimeout(() => this._tone(990, 0.18, 0.05, 'triangle'), 90);
  }

  click() { this._tone(1200, 0.05, 0.05, 'square'); }
  beep(ok) { this._tone(ok ? 880 : 220, ok ? 0.16 : 0.25, 0.08, 'square'); }
  success() {
    [523, 659, 784].forEach((f, i) => setTimeout(() => this._tone(f, 0.3, 0.06, 'triangle'), i * 110));
  }

  stinger() {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    [110, 155, 233, 311].forEach((f) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 1.45);
    });
    this._noiseBurst(0.6, 3000, 1.5, 0.09);
  }

  growl(pan = 0, gain = 1) {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(58, t);
    o.frequency.linearRampToValueAtTime(42, t + 1.4);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 11;
    const lg = ctx.createGain(); lg.gain.value = 8;
    lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 1.5);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12 * gain, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.connect(f); f.connect(g);
    if (p) { p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    o.start(t); o.stop(t + 1.55);
  }

  creatureStep(gain = 1, pan = 0) {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(52, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22 * gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.connect(g);
    if (p) { p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    o.start(t); o.stop(t + 0.25);
  }

  heartbeat(intensity = 1) {
    if (!this.ready) return;
    const t = this._now();
    const g = 0.1 + 0.16 * intensity;
    this._thump(t, g);
    this._thump(t + 0.22, g * 0.65);
  }

  _thump(t, g) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(58, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 0.16);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(g, t + 0.02);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(gn); gn.connect(this.master);
    o.start(t); o.stop(t + 0.22);
  }

  whisper() {
    if (!this.ready) return;
    const ctx = this.ctx;
    for (let i = 0; i < 7; i++) {
      const t = this._now() + i * 0.42 + Math.random() * 0.12;
      const s = ctx.createBufferSource(); s.buffer = this.noise;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass';
      f.frequency.value = 900 + Math.random() * 1600; f.Q.value = 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.055, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(t, Math.random(), 0.4);
    }
  }

  gramophone() {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 6.2);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + 6.3);
    this._tone(180, 6, 0.02, 'sine', 150);
  }
}
