// Sons et musique entièrement synthétisés (Web Audio). Composition originale à cinq temps, cloches et basse.
const MOTIFS = [[0, 7, 3, 10, 8], [12, 7, 8, 3, 2], [0, 3, 10, 7, 14], [15, 12, 8, 10, 7]];
const BASS = [0, 0, -4, -2, 0, 0, 3, -5];
const f = (n) => 146.83 * 2 ** (n / 12);

export class Audio {
  constructor() { this.volume = 0.7; this.music = 0.6; this.level = 0; this.target = 0; this.step = 0; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new AudioContext();
    this.master = c.createGain(); this.master.gain.value = this.volume;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; this.master.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 3.2; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.45; this.verb.connect(vg).connect(this.master);
    this.mus = c.createGain(); this.mus.gain.value = this.music; this.mus.connect(this.master); this.mus.connect(this.verb);
    // Nappe continue
    const lp = this.padFilter = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; const pg = c.createGain(); pg.gain.value = 0.05; lp.connect(pg).connect(this.mus);
    for (const [n, det] of [[-12, -6], [-12, 6], [-5, 3], [3, -4]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f(n); o.detune.value = det; o.connect(lp); o.start(); }
    this.next = c.currentTime + 0.1; this.timer = setInterval(() => this.schedule(), 60);
  }

  setVolume(v) { this.volume = v; if (this.ctx) this.master.gain.value = v; }
  setMusic(v) { this.music = v; if (this.ctx) this.mus.gain.value = v; }
  suspend() { this.ctx?.suspend(); }

  schedule() {
    const c = this.ctx; if (c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.2) {
      const t = this.next; const s = this.step++; const beat = s % 10; const bar = Math.floor(s / 10);
      this.level += (this.target - this.level) * 0.12; const L = this.level;
      this.padFilter.frequency.setTargetAtTime(260 + L * 420, t, 0.4);
      const m = MOTIFS[Math.floor(bar / 2) % 4];
      if (beat % 2 === 0 && (L > 0.6 || (bar % 2 === 0 && beat !== 6))) this.bell(f(m[beat / 2]), 0.05 + L * 0.015, 1.6, this.mus, t);
      if (L > 0.5 && [0, 3, 6, 8].includes(beat)) this.tone({ type: 'sawtooth', f0: f(BASS[bar % 8] - 24), f1: f(BASS[bar % 8] - 24), dur: 0.22, gain: 0.13 * Math.min(1, L), out: this.mus, t, lp: 420 });
      if (L > 0.5 && (beat === 0 || beat === 6)) this.tone({ f0: 120, f1: 42, dur: 0.24, gain: 0.32 * Math.min(1, L), out: this.mus, t });
      if (L > 0.8) this.hiss({ dur: 0.04, gain: beat % 2 ? 0.05 : 0.025, freq: 7500, type: 'highpass', out: this.mus, t });
      if (L > 1.4 && (beat === 4 || beat === 9)) this.hiss({ dur: 0.16, gain: 0.13, freq: 1700, type: 'bandpass', out: this.mus, t });
      this.next += 60 / (92 + (L > 1.4 ? 16 : 0)) / 2;
    }
  }

  tone({ type = 'sine', f0, f1 = f0, dur, gain, out = this.master, t = this.ctx.currentTime, lp = 0 }) {
    const c = this.ctx; const o = c.createOscillator(); const g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (lp) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; o.connect(b).connect(g); } else o.connect(g);
    g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }

  hiss({ dur, gain, freq = 1000, f1 = freq, type = 'lowpass', q = 0.8, out = this.master, t = this.ctx.currentTime }) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(); const g = c.createGain();
    b.type = type; b.Q.value = q; b.frequency.setValueAtTime(freq, t); b.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  // Partiels inharmoniques d'une cloche
  bell(freq, gain, dur, out = this.master, t = this.ctx.currentTime) {
    for (const [r, a, d] of [[0.5, 0.6, 1], [1, 1, 0.8], [1.19, 0.5, 0.6], [1.5, 0.35, 0.5], [2, 0.5, 0.4], [2.74, 0.25, 0.25], [4.1, 0.12, 0.12]]) this.tone({ f0: freq * r, dur: dur * d, gain: gain * a, out, t });
  }

  // Sortie spatialisée relative au joueur
  at(pos) {
    if (!pos || !this.listener) return this.master;
    const { x, z, yaw } = this.listener; const dx = pos.x - x; const dz = pos.z - z; const d = Math.hypot(dx, dz) || 1;
    const g = this.ctx.createGain(); g.gain.value = 1 / (1 + (d / 11) ** 2 * 0.6); const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-0.9, Math.min(0.9, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d)) * Math.min(1, d / 3);
    g.connect(p); p.connect(this.master); p.connect(this.verb); return g;
  }

  // Recharge du bouclier : montée continue, interrompue net si un dégât survient.
  charge(dur) {
    this.stopCharge(); const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.08); g.gain.setValueAtTime(0.13, t + dur); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.35); g.connect(this.master); g.connect(this.verb);
    for (const [type, f0, f1, k] of [['sine', 210, 840, 1], ['triangle', 315, 1260, 0.4]]) { const o = c.createOscillator(); const v = c.createGain(); v.gain.value = k; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(v).connect(g); o.start(t); o.stop(t + dur + 0.4); }
    this.charging = g;
  }

  stopCharge() { const g = this.charging; if (!g) return; const t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.02); this.charging = null; }

  play(name, pos) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const o = this.at(pos); const r = 0.94 + Math.random() * 0.12;
    const S = {
      rivet: () => { this.hiss({ dur: 0.09, gain: 0.34, freq: 3800 * r, f1: 500 }); this.tone({ type: 'square', f0: 230 * r, f1: 60, dur: 0.07, gain: 0.13, lp: 1400 }); this.tone({ f0: 135 * r, f1: 42, dur: 0.11, gain: 0.34 }); this.hiss({ dur: 0.25, gain: 0.05, freq: 900, out: this.verb }); },
      percuteur: () => { this.hiss({ dur: 0.2, gain: 0.5, freq: 5200 * r, f1: 260 }); this.tone({ f0: 210, f1: 38, dur: 0.24, gain: 0.5 }); this.tone({ f0: 95, f1: 26, dur: 0.42, gain: 0.5 }); this.tone({ type: 'triangle', f0: 1300 * r, f1: 500, dur: 0.12, gain: 0.08 }); this.hiss({ dur: 0.4, gain: 0.1, freq: 1200, out: this.verb }); },
      fracas: () => { this.hiss({ dur: 0.32, gain: 0.75, freq: 2600 * r, f1: 130 }); this.tone({ f0: 150, f1: 30, dur: 0.32, gain: 0.7 }); this.tone({ f0: 80, f1: 24, dur: 0.5, gain: 0.55 }); this.hiss({ dur: 0.07, gain: 0.12, freq: 2400, type: 'bandpass', t: this.ctx.currentTime + 0.4 }); },
      empty: () => this.tone({ type: 'square', f0: 900, f1: 700, dur: 0.03, gain: 0.07 }),
      reload: () => { for (const [d, fr] of [[0, 1500], [0.35, 900], [0.75, 2100]]) this.hiss({ dur: 0.05, gain: 0.16, freq: fr, type: 'bandpass', q: 3, t: this.ctx.currentTime + d }); },
      swap: () => this.hiss({ dur: 0.1, gain: 0.12, freq: 1000, f1: 2600, type: 'bandpass', q: 2 }),
      melee: () => this.hiss({ dur: 0.2, gain: 0.3, freq: 500, f1: 2200, type: 'bandpass', q: 1.5 }),
      stomp: () => { this.tone({ f0: 72, f1: 28, dur: 0.2, gain: 0.5 }); this.hiss({ dur: 0.1, gain: 0.12, freq: 700 }); },
      thud: () => { this.tone({ f0: 160, f1: 40, dur: 0.16, gain: 0.5 }); this.hiss({ dur: 0.08, gain: 0.25, freq: 1800 }); },
      hit: () => this.tone({ type: 'triangle', f0: 1900 * r, f1: 1500, dur: 0.05, gain: 0.1 }),
      crit: () => { this.tone({ type: 'triangle', f0: 2700, f1: 2300, dur: 0.1, gain: 0.15 }); },
      block: () => this.bell(620 * r, 0.07, 0.35, o),
      crack: () => { this.hiss({ dur: 0.25, gain: 0.35, freq: 5200, f1: 1800, type: 'highpass', out: o }); this.bell(880 * r, 0.12, 0.7, o); },
      bigcrack: () => { this.hiss({ dur: 0.7, gain: 0.6, freq: 3400, f1: 500, out: o }); this.bell(196, 0.3, 2.4, o); },
      bolt: () => { this.tone({ type: 'triangle', f0: 760 * r, f1: 330, dur: 0.14, gain: 0.2, out: o }); this.hiss({ dur: 0.08, gain: 0.1, freq: 2000, type: 'bandpass', out: o }); },
      heavy: () => { this.bell(147 * r, 0.3, 0.8, o); this.tone({ f0: 180, f1: 50, dur: 0.3, gain: 0.3, out: o }); },
      charge: () => this.tone({ type: 'sine', f0: 320, f1: 1280, dur: 1.4, gain: 0.13, out: o }),
      sniper: () => { this.tone({ type: 'sawtooth', f0: 1900, f1: 160, dur: 0.24, gain: 0.25, out: o, lp: 4000 }); this.hiss({ dur: 0.2, gain: 0.25, freq: 4000, f1: 500, out: o }); },
      lunge: () => { this.bell(1250 * r, 0.12, 0.3, o); },
      spawn: () => { this.bell(440 * r, 0.09, 1.1, o); this.bell(660 * r, 0.06, 0.9, o); },
      hurt: () => { this.hiss({ dur: 0.12, gain: 0.22, freq: 1200, f1: 300 }); this.tone({ f0: 240, f1: 110, dur: 0.12, gain: 0.2 }); },
      shieldDown: () => { this.tone({ type: 'sawtooth', f0: 620, f1: 90, dur: 0.5, gain: 0.2, lp: 2000 }); this.hiss({ dur: 0.35, gain: 0.25, freq: 3000, f1: 400 }); },
      shieldHit: () => { this.tone({ type: 'triangle', f0: 1150 * r, f1: 420, dur: 0.1, gain: 0.13 }); this.hiss({ dur: 0.08, gain: 0.13, freq: 3200, type: 'bandpass' }); },
      low: () => this.tone({ type: 'triangle', f0: 520, f1: 500, dur: 0.09, gain: 0.09 }),
      boom: () => { this.hiss({ dur: 0.8, gain: 0.8, freq: 1700, f1: 60, out: o }); this.tone({ f0: 110, f1: 25, dur: 0.7, gain: 0.8, out: o }); },
      throw: () => this.hiss({ dur: 0.16, gain: 0.14, freq: 700, f1: 1700, type: 'bandpass' }),
      bounce: () => this.tone({ type: 'triangle', f0: 950 * r, f1: 700, dur: 0.05, gain: 0.12, out: o }),
      step: () => this.hiss({ dur: 0.07, gain: 0.05, freq: 900 * r, f1: 300 }),
      land: () => { this.tone({ f0: 100, f1: 50, dur: 0.1, gain: 0.2 }); this.hiss({ dur: 0.1, gain: 0.1, freq: 800 }); },
      pickup: () => { this.tone({ f0: 660, dur: 0.1, gain: 0.1 }); this.tone({ f0: 990, dur: 0.16, gain: 0.1, t: this.ctx.currentTime + 0.08 }); },
      objective: () => { [0, 7, 12].forEach((n, i) => this.bell(f(n + 12), 0.08, 1.2, this.master, this.ctx.currentTime + i * 0.12)); },
      radio: () => { this.hiss({ dur: 0.1, gain: 0.07, freq: 2200, type: 'bandpass', q: 2 }); this.tone({ type: 'square', f0: 1200, dur: 0.05, gain: 0.03 }); },
      door: () => { this.hiss({ dur: 1.2, gain: 0.2, freq: 260, f1: 600, out: o }); this.tone({ type: 'sawtooth', f0: 60, f1: 42, dur: 1.1, gain: 0.2, lp: 300, out: o }); },
      toll: () => { this.bell(73.4, 0.6, 5); this.tone({ f0: 73, f1: 36, dur: 1.4, gain: 0.5 }); },
      death: () => { this.tone({ type: 'sawtooth', f0: 300, f1: 36, dur: 1.4, gain: 0.25, lp: 900 }); this.bell(110, 0.2, 2.5); },
    };
    S[name]?.();
  }
}
