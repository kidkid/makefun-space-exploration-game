// Procedural Web Audio API soundscape and tactile SFX (100% offline)

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.droneGain = null;
    this.thrustGain = null;
    this.started = false;
  }

  init() {
    if (this.started || !this.enabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.started = true;

    // Subtle deep-space ambient fifth pad
    const master = this.ctx.createGain();
    master.gain.value = 0.035;
    master.connect(this.ctx.destination);
    this.droneGain = master;

    for (const freq of [55, 82.41, 110]) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      osc.type = 'sine';
      osc.frequency.value = freq;
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      osc.connect(filter);
      filter.connect(master);
      osc.start();
    }

    // Continuous thruster noise channel modulated by throttle
    const bufSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    this.thrustGain = this.ctx.createGain();
    this.thrustGain.gain.value = 0;

    noise.connect(filter);
    filter.connect(this.thrustGain);
    this.thrustGain.connect(this.ctx.destination);
    noise.start();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled && this.ctx) {
      if (this.droneGain) this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      if (this.thrustGain) this.thrustGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    } else if (this.enabled) {
      if (!this.started) this.init();
      if (this.ctx?.state === 'suspended') this.ctx.resume();
      if (this.droneGain) this.droneGain.gain.setTargetAtTime(0.035, this.ctx.currentTime, 0.2);
    }
    return this.enabled;
  }

  setThrust(level) {
    if (!this.ctx || !this.thrustGain || !this.enabled) return;
    const target = Math.min(0.09, Math.max(0, level * 0.07));
    this.thrustGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  playPulseScan() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.55);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playEcho(pitchScale = 1) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitchScale, now);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playDiscovery(isRelic = false) {
    if (!this.ctx || !this.enabled) return;
    const notes = isRelic ? [440, 554.37, 659.25, 880] : [392, 493.88, 587.33];
    notes.forEach((freq, idx) => {
      const t = this.ctx.currentTime + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  playDamage() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }
}
