// Gentle music and all sound effects, made live with Web Audio.
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[53, 60, 64, 69], [57, 60, 64, 67], [58, 62, 65, 69], [60, 64, 67, 70], [53, 57, 60, 64], [50, 57, 60, 65], [55, 58, 62, 65], [48, 55, 58, 64]];
const SCALE = [65, 67, 69, 72, 74, 77, 79, 81, 84];
const EIGHTH = 60 / 92 / 2;   // eighth notes

export class Sound {
  constructor(muted) { this.muted = muted; this.night = 0; this.pace = 1; this.ctx = null; this.playing = false; this.key = 0; }

  // Browsers only allow sound after a key press or tap.
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(); c.resume();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.85;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; this.master.connect(comp).connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0; this.music.gain.linearRampToValueAtTime(0.5, c.currentTime + 2.5); this.music.connect(this.master);
    this.fx = c.createGain(); this.fx.gain.value = 0.8; this.fx.connect(this.master);
    // A soft room, from a burst of fading noise.
    const len = c.sampleRate * 1.9, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.28; this.verb.connect(wet).connect(this.master);
    this.music.connect(this.verb);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.master); s.start(); return g; };
    this.rainG = loop('bandpass', 2600, 0.35); this.rollG = loop('lowpass', 210, 0.8); this.windG = loop('bandpass', 420, 0.7);
    this.stepN = 0; this.next = c.currentTime + 0.15; this.last = 4;
    setInterval(() => this.schedule(), 60);
  }

  setMuted(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.04); }

  note(t, f, dur, { type = 'sine', vol = 0.2, to = this.music, attack = 0.005, slide, cut } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.connect(b).connect(g); } else o.connect(g);
    g.connect(to); o.start(t); o.stop(t + dur + 0.05);
  }
  hiss(t, dur, freq, vol, type = 'lowpass', to = this.fx, end = freq) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(freq, t); b.frequency.exponentialRampToValueAtTime(end, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  // Music box note: a sine with a quick, bright second partial.
  pluck(t, n, vol) { this.note(t, hz(n), 1.5, { vol }); this.note(t, hz(n) * 3.01, 0.3, { vol: vol * 0.22 }); this.note(t, hz(n) * 2, 0.7, { vol: vol * 0.25 }); }

  schedule() {
    const c = this.ctx; if (c.state !== 'running') return; const BEAT = EIGHTH / this.pace;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;   // after a sleeping tab
    while (this.next < c.currentTime + 0.2) {
      const t = this.next, i = this.stepN++, s = i % 8, chord = CHORDS[Math.floor(i / 8) % CHORDS.length], K = this.key, calm = this.night > 0.5 || !this.playing;
      if (s === 0) for (const n of chord) { this.note(t, hz(n + K + 12), BEAT * 9.5, { type: 'triangle', vol: 0.035, attack: 0.5, cut: 1300 }); this.note(t, hz(n + K + 12) * 1.004, BEAT * 9.5, { vol: 0.035, attack: 0.7 }); }
      if (s === 0 || (s === 5 && !calm)) this.note(t, hz(chord[0] + (K > 4 ? K - 12 : K) - 12 + (s ? 7 : 0)), BEAT * 3.2, { type: 'triangle', vol: 0.2, cut: 500 });
      const chance = calm ? [0.7, 0, 0.35, 0, 0.5, 0, 0.3, 0][s] : [0.95, 0.25, 0.7, 0.4, 0.8, 0.3, 0.7, 0.35][s];
      if (Math.random() < chance) {
        this.last = Math.max(0, Math.min(8, this.last + Math.floor(Math.random() * 5) - 2));
        let n = SCALE[this.last];
        if (s % 4 === 0) n = SCALE.reduce((b, k) => (chord.some((q) => (q - k) % 12 === 0) && Math.abs(k - n) < Math.abs(b - n) ? k : b), 99); if (n === 99) n = SCALE[this.last];
        this.pluck(t + (s % 2) * BEAT * 0.12, n + K, 0.13);
      }
      if (!calm) { if (s % 2) this.hiss(t + BEAT * 0.12, 0.05, 6500, 0.028, 'highpass', this.music); if (s === 2 || s === 6) this.hiss(t, 0.08, 1900, 0.05, 'bandpass', this.music); if (s % 4 === 0) this.note(t, 120, 0.16, { slide: 48, vol: 0.2 }); }
      this.next += BEAT;
    }
  }

  ambience({ rain, wind, rolling }) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.rainG.gain.setTargetAtTime(rain * 0.09, t, 0.4); this.windG.gain.setTargetAtTime(Math.max(0, wind - 12) * 0.0011, t, 0.5); this.rollG.gain.setTargetAtTime(rolling * 0.17, t, 0.05);
  }
  play(name, k = 1) {
    if (!this.ctx) return; const t = this.ctx.currentTime, to = this.fx;
    if (name === 'jump') { this.note(t, 250 + k * 60, 0.26, { slide: 560 + k * 420, vol: 0.2, to }); this.note(t, 500, 0.12, { type: 'triangle', slide: 1100, vol: 0.05, to }); }
    if (name === 'land') { this.note(t, 150, 0.17, { slide: 58, vol: 0.12 + k * 0.22, to }); this.hiss(t, 0.09, 900, 0.05 + 0.1 * k); this.note(t, 420, 0.05, { type: 'triangle', vol: 0.05, to }); }
    if (name === 'collect') { const n = 79 + [0, 2, 4, 7, 9, 12][Math.min(5, k)]; this.note(t, hz(n), 0.22, { vol: 0.13, to }); this.note(t + 0.07, hz(n + 5), 0.4, { vol: 0.13, to }); this.note(t + 0.07, hz(n + 17), 0.25, { vol: 0.035, to }); }
    if (name === 'snap') { this.hiss(t, 0.07, 3200, 0.55, 'bandpass'); this.note(t, 900, 0.09, { type: 'square', slide: 160, vol: 0.12, to, cut: 2500 }); }
    if (name === 'bonk') { this.note(t, 210, 0.22, { type: 'triangle', slide: 80, vol: 0.4, to }); this.hiss(t, 0.14, 700, 0.35); }
    if (name === 'clang') { for (const f of [720, 1130, 1610, 2370]) this.note(t, f, 0.75, { vol: 0.07, to }); this.hiss(t, 0.05, 4000, 0.25, 'bandpass'); }
    if (name === 'whee') this.note(t, 900, 0.85, { slide: 190, vol: 0.13, to });
    if (name === 'over') [72, 69, 65, 60].forEach((n, i) => { this.note(t + 0.15 + i * 0.15, hz(n), 0.6, { type: 'triangle', vol: 0.13, to }); });
    if (name === 'best') [72, 77, 81, 84].forEach((n, i) => { this.note(t + 0.15 + i * 0.11, hz(n), 0.7, { vol: 0.14, to }); });
    if (name === 'good') [72, 76, 79, 84, 88].forEach((n, i) => this.pluck(t + i * 0.055, n, 0.15));
    if (name === 'bad') { this.note(t, 420, 0.5, { type: 'sawtooth', slide: 95, vol: 0.06, to }); this.note(t + 0.07, 300, 0.55, { type: 'triangle', slide: 70, vol: 0.14, to }); }
    if (name === 'ramp') { this.note(t, 160, 0.85, { type: 'sawtooth', slide: 760, vol: 0.07, to, cut: 1800 }); this.hiss(t, 0.85, 300, 0.2, 'bandpass', to, 2600); }
    if (name === 'launch') { this.hiss(t, 1.1, 700, 0.4, 'bandpass', to, 4200); this.note(t, 300, 0.7, { slide: 1500, vol: 0.16, to }); [72, 76, 79, 84].forEach((n, i) => this.pluck(t + 0.05 + i * 0.06, n + this.key, 0.14)); }
    if (name === 'grab') { this.note(t, 190, 0.14, { type: 'triangle', slide: 120, vol: 0.3, to }); this.note(t + 0.05, 620, 0.35, { slide: 420, vol: 0.09, to }); this.hiss(t + 1.05, 1.6, 260, 0.3, 'bandpass', to, 2400); }
    if (name === 'warp') { [60, 67, 72, 76, 79, 84, 88, 91].forEach((n, i) => this.pluck(t + i * 0.05, n + this.key, 0.13)); this.hiss(t, 1.4, 5200, 0.2, 'bandpass', to, 500); this.note(t, 90, 1.1, { slide: 45, vol: 0.3, to }); }
    if (name === 'trick') { this.hiss(t, 0.26, 600, 0.16, 'bandpass', to, 2600); this.note(t, 420, 0.24, { slide: 980, vol: 0.09, to }); }
    if (name === 'landed') { [84, 88, 91].forEach((n, i) => this.pluck(t + i * 0.05, n + Math.min(7, k), 0.13)); }
    if (name === 'close') { this.hiss(t, 0.4, 3000, 0.16, 'bandpass', to, 500); this.note(t, 1250, 0.3, { slide: 700, vol: 0.07, to }); }
    if (name === 'fever') { [72, 76, 79, 84, 79, 84, 88, 91, 96].forEach((n, i) => this.pluck(t + i * 0.065, n, 0.17)); this.hiss(t, 0.9, 900, 0.2, 'bandpass', to, 5200); }
    if (name === 'bang') { this.hiss(t, 0.35, 1800, 0.13, 'lowpass', to, 200); this.note(t, 160, 0.2, { slide: 60, vol: 0.09, to }); }
    if (name === 'shoot') { this.note(t, 330 + Math.random() * 50, 0.13, { slide: 760, vol: 0.1, to }); this.hiss(t, 0.07, 1300, 0.12, 'bandpass'); }
    if (name === 'splat') { this.hiss(t, 0.13, 1500, 0.26, 'lowpass', to, 300); this.note(t, 260 + k * 60, 0.13, { type: 'triangle', slide: 95, vol: 0.16, to }); }
    if (name === 'pop') { this.hiss(t, 0.22, 2400, 0.28, 'lowpass', to, 260); this.note(t, 140, 0.14, { slide: 620, vol: 0.2, to }); this.pluck(t + 0.08, 81 + Math.floor(Math.random() * 3) * 2, 0.1); }
    if (name === 'meow') { const f = (k || 1) * (560 + Math.random() * 160); this.note(t, f * 0.8, 0.16, { type: 'sawtooth', slide: f * 1.35, vol: 0.05, to, cut: 1900, attack: 0.03 }); this.note(t + 0.13, f * 1.35, 0.34, { type: 'sawtooth', slide: f * 0.7, vol: 0.055, to, cut: 1500, attack: 0.03 }); }
    if (name === 'spit') this.hiss(t, 0.5, 3600, 0.22, 'highpass', to, 5200);
    if (name === 'slam') { this.note(t, 120, 0.42, { slide: 34, vol: 0.5, to }); this.hiss(t, 0.3, 700, 0.5, 'lowpass', to, 90); }
    if (name === 'throw') this.note(t, 300, 0.45, { slide: 720, vol: 0.07, to });
    if (name === 'fade') this.note(t, 520, 0.22, { slide: 300, vol: 0.06, to });
    if (name === 'pick') this.pluck(t, 76, 0.12);
    if (name === 'buy') { [77, 81, 84, 89].forEach((n, i) => this.pluck(t + i * 0.08, n, 0.15)); for (let i = 0; i < 6; i++) this.note(t + 0.3 + i * 0.05, 2600 + Math.random() * 2200, 0.16, { vol: 0.035, to }); }
    if (name === 'faster') { this.hiss(t, 0.55, 500, 0.2, 'bandpass', to, 3400); this.note(t, 330, 0.4, { type: 'triangle', slide: 880, vol: 0.09, to }); }
    if (name === 'thunder') { const d = t + 0.25 + Math.random() * 0.9; this.hiss(d, 0.5, 900, 0.32, 'lowpass', this.fx, 200); this.hiss(d + 0.1, 3.2, 230, 0.8, 'lowpass', this.fx, 60); }
  }
}
