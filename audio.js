// audio.js — every sound is synthesised at runtime. Buses: ambience / sfx / music, with a shared reverb.
export class AudioEngine {
  constructor() {
    this.ready = false;
    this.vol = 0.9;
    this.musicVol = 0.6;
    this.sfxVol = 1.0;
    this.ambVol = 0.9;
    this.sudden = 1.0;          // 1 = normal, 0.45 = softened stingers
    this.tension = 0;           // 0..1 driven by the creature
    this._hbT = 0;
    this._creakT = 6;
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

    // --- reverb (generated impulse) ---
    const conv = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.9);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (1 - t * 0.2);
      }
    }
    conv.buffer = ir;
    this.reverb = ctx.createGain();
    this.reverb.gain.value = 0.35;
    conv.connect(this.reverb);
    this.reverb.connect(this.master);

    this.amb = ctx.createGain(); this.amb.gain.value = this.ambVol; this.amb.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.master);
    this.sfxSend = ctx.createGain(); this.sfxSend.gain.value = 0.5;
    this.sfx.connect(this.sfxSend); this.sfxSend.connect(conv);
    this.music = ctx.createGain(); this.music.gain.value = 0; this.music.connect(this.master);
    this.musicSend = ctx.createGain(); this.musicSend.gain.value = 0.6;
    this.music.connect(this.musicSend); this.musicSend.connect(conv);

    // noise buffer
    const nlen = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const nd = buf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
    this.noise = buf;

    // --- wind ambience ---
    const wind = ctx.createBufferSource();
    wind.buffer = buf; wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass'; wf.frequency.value = 430; wf.Q.value = 0.65;
    const wg = ctx.createGain(); wg.gain.value = 0.05;
    wind.connect(wf); wf.connect(wg); wg.connect(this.amb);
    wind.start();
    this.windFilter = wf;
    this.windGain = wg;

    // --- low drone ---
    const droneGain = ctx.createGain(); droneGain.gain.value = 0.07;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 230;
    lp.connect(droneGain); droneGain.connect(this.amb);
    [46, 69, 92.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'sawtooth';
      o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = i === 0 ? 1 : 0.2;
      o.connect(g); g.connect(lp); o.start();
    });
    this.droneGain = droneGain;

    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoG = ctx.createGain(); lfoG.gain.value = 180;
    lfo.connect(lfoG); lfoG.connect(wf.frequency); lfo.start();

    // --- music tension layer: slow pulsing fifth + dissonant shimmer ---
    const mGain = ctx.createGain(); mGain.gain.value = 0.0;
    mGain.connect(this.music);
    const mFilt = ctx.createBiquadFilter(); mFilt.type = 'lowpass'; mFilt.frequency.value = 700;
    mFilt.connect(mGain);
    [55, 82.5, 110.3].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0.18 / (i + 1);
      o.connect(g); g.connect(mFilt); o.start();
    });
    const pulse = ctx.createOscillator(); pulse.frequency.value = 0.5;
    const pulseG = ctx.createGain(); pulseG.gain.value = 0.12;
    pulse.connect(pulseG); pulseG.connect(mGain.gain); pulse.start();
    this.musicGain = mGain;

    this.ready = true;
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  setMusic(v) { this.musicVol = v; }
  setSfx(v) { this.sfxVol = v; if (this.sfx) this.sfx.gain.value = v; }
  setAmbience(v) { this.ambVol = v; if (this.amb) this.amb.gain.value = v; }
  setSudden(v) { this.sudden = v ? 0.45 : 1; }
  setMuted(m) { if (this.master) this.master.gain.value = m ? 0 : this.vol; }

  // called every frame from the game: 0 = calm, 1 = being hunted
  setTension(t) {
    if (!this.ready) return;
    this.tension += (t - this.tension) * 0.06;
    const target = this.tension * this.musicVol * 0.55;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.5);
    // the room breathes with the tension
    this.windGain.gain.setTargetAtTime(0.045 + this.tension * 0.05, this.ctx.currentTime, 0.8);
    this.droneGain.gain.setTargetAtTime(0.06 + this.tension * 0.09, this.ctx.currentTime, 0.8);
  }

  _now() { return this.ctx.currentTime; }

  _panner(pan) {
    if (!this.ctx.createStereoPanner) return null;
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan || 0));
    return p;
  }

  _noiseBurst(dur, freq, q, gain, type = 'bandpass', pan = 0) {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = this._panner(pan);
    s.connect(f); f.connect(g);
    if (p) { g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    s.start(t, Math.random() * 1.2, dur + 0.05);
  }

  _tone(freq, dur, gain, type = 'sine', slideTo = null, bus = null) {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // surface: 'wood' | 'tile' | 'dirt' | 'metal'
  footstep(kind = 'walk', surface = 'wood') {
    const base = kind === 'run' ? 0.17 : kind === 'crouch' ? 0.045 : 0.095;
    const map = { wood: [680, 1.0, 0.9], tile: [1500, 1.6, 1.15], dirt: [420, 0.8, 0.75], metal: [2200, 2.4, 1.3] };
    const [f, q, gmul] = map[surface] || map.wood;
    this._noiseBurst(0.12, f * (0.92 + Math.random() * 0.16), q, base * gmul);
    this._tone(surface === 'tile' ? 95 : 68, 0.08, base * 0.55, 'sine');
    if (surface === 'metal') this._tone(420, 0.18, base * 0.3, 'triangle');
  }

  door(pan = 0) {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(125, t);
    o.frequency.linearRampToValueAtTime(72, t + 0.9);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 820; f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    const p = this._panner(pan);
    o.connect(f); f.connect(g);
    if (p) { g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    o.start(t); o.stop(t + 1.05);
    this._noiseBurst(0.4, 1400, 2, 0.05, 'bandpass', pan);
  }

  creak(pan = 0) {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const f0 = 220 + Math.random() * 160;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * 0.55, t + 1.6);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = f0; f.Q.value = 7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.035, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    const p = this._panner(pan);
    o.connect(f); f.connect(g);
    if (p) { g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    o.start(t); o.stop(t + 1.9);
  }

  pipe(pan = 0) {
    this._tone(180 + Math.random() * 90, 0.5, 0.05, 'square', null, this.sfx);
    this._noiseBurst(0.25, 900, 3, 0.03, 'bandpass', pan);
  }

  glass(pan = 0) {
    if (!this.ready) return;
    for (let i = 0; i < 5; i++) {
      this._noiseBurst(0.09 + Math.random() * 0.1, 2600 + Math.random() * 3200, 3, 0.07, 'bandpass', pan);
    }
    this._tone(2400, 0.12, 0.05, 'triangle');
  }

  locked() { this._tone(180, 0.09, 0.09 * this.sudden, 'square'); this._tone(120, 0.14, 0.08 * this.sudden, 'square'); }
  pickup() { this._tone(660, 0.12, 0.07, 'triangle'); setTimeout(() => this._tone(990, 0.18, 0.05, 'triangle'), 90); }
  click() { this._tone(1200, 0.05, 0.05, 'square'); }
  beep(ok) { this._tone(ok ? 880 : 220, ok ? 0.16 : 0.25, 0.08, 'square'); }
  success() { [523, 659, 784].forEach((f, i) => setTimeout(() => this._tone(f, 0.3, 0.06, 'triangle'), i * 110)); }

  stinger() {
    if (!this.ready) return;
    const ctx = this.ctx, t = this._now();
    [110, 155, 233, 311].forEach((f) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05 * this.sudden, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 1.45);
    });
    this._noiseBurst(0.6, 3000, 1.5, 0.09 * this.sudden);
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
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.value = 260 + 400 * Math.min(1, gain);   // far = muffled
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12 * gain, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    const p = this._panner(pan);
    o.connect(f); f.connect(g);
    if (p) { g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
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
    const p = this._panner(pan);
    o.connect(g);
    if (p) { g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    o.start(t); o.stop(t + 0.25);
    this._noiseBurst(0.09, 2400, 1.2, 0.02 * gain, 'bandpass', pan);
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
    o.connect(gn); gn.connect(this.sfx);
    o.start(t); o.stop(t + 0.22);
  }

  whisper(pan = 0) {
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
      const p = this._panner(pan);
      s.connect(f); f.connect(g);
      if (p) { g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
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
    s.connect(f); f.connect(g); g.connect(this.sfx);
    s.start(t); s.stop(t + 6.3);
    this._tone(180, 6, 0.02, 'sine', 150);
  }

  // random room ambience: creaks and pipes, called from the game loop
  tickAmbience(dt, pan = 0) {
    if (!this.ready) return;
    this._creakT -= dt;
    if (this._creakT <= 0) {
      this._creakT = 12 + Math.random() * 22;
      if (Math.random() < 0.55) this.creak(pan * 0.8);
      else this.pipe(pan * 0.8);
    }
  }
}
