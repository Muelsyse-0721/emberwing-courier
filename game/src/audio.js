// All sound is synthesised in the browser: twin-prop drone that follows
// the throttle, wind that follows the airspeed, and little courier chimes
// for gates and deliveries. Nothing is loaded, nothing is sampled.
export class CourierAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.wind = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a low-pass, plus a prop-rate pulse.
    const engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420; filter.Q.value = 2.2;
    const oscA = ctx.createOscillator(); oscA.type = 'sawtooth'; oscA.frequency.value = 58;
    const oscB = ctx.createOscillator(); oscB.type = 'square'; oscB.frequency.value = 116.5;
    const gainB = ctx.createGain(); gainB.gain.value = 0.35;
    oscA.connect(filter); oscB.connect(gainB); gainB.connect(filter);
    filter.connect(engineGain); engineGain.connect(this.master);
    oscA.start(); oscB.start();
    this.engine = { oscA, oscB, filter, gain: engineGain };
    // Wind: filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 640; windFilter.Q.value = 0.7;
    const windGain = ctx.createGain(); windGain.gain.value = 0.0;
    noise.connect(windFilter); windFilter.connect(windGain); windGain.connect(this.master);
    noise.start();
    this.wind = { filter: windFilter, gain: windGain };
  }

  update(plane, flying) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 0.25 + plane.throttle * 0.95 : 0;
    this.engine.oscA.frequency.setTargetAtTime(46 + rpm * 62, t, 0.08);
    this.engine.oscB.frequency.setTargetAtTime(92 + rpm * 125, t, 0.08);
    this.engine.filter.frequency.setTargetAtTime(300 + rpm * 620, t, 0.1);
    this.engine.gain.gain.setTargetAtTime(flying ? 0.055 + plane.throttle * 0.075 : 0, t, 0.12);
    const windAmt = flying ? Math.min(0.16, (plane.speed / 215) ** 2 * 0.17) : 0;
    this.wind.gain.gain.setTargetAtTime(windAmt, t, 0.15);
    this.wind.filter.frequency.setTargetAtTime(420 + plane.speed * 4.2, t, 0.2);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, when = 0, glideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  gate(centre) {
    this.tone(centre ? 1046 : 784, 0.34, 'sine', 0.18);
    this.tone(centre ? 1568 : 1175, 0.42, 'sine', 0.14, 0.09);
    if (centre) this.tone(2093, 0.5, 'triangle', 0.10, 0.18);
  }
  delivery() { this.tone(659, 0.3, 'triangle', 0.17); this.tone(988, 0.45, 'triangle', 0.15, 0.12); }
  miss() { this.tone(220, 0.4, 'sawtooth', 0.07, 0, 147); }
  drop() { this.tone(520, 0.5, 'sine', 0.10, 0, 190); }
  clunk() { this.tone(96, 0.22, 'sine', 0.30, 0, 52); this.tone(210, 0.12, 'square', 0.06); }
  alarm() { this.tone(880, 0.16, 'square', 0.055); this.tone(880, 0.16, 'square', 0.055, 0.22); }
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.16, i * 0.14));
    this.tone(1318, 0.9, 'sine', 0.13, 0.58);
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.8;
    return this.muted;
  }
}
