// All sound is synthesized with WebAudio — no audio files.
import { Storage } from './storage';

class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  muted = Storage.muted();

  /** Must be called from a user gesture at least once. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.startMusic();
  }

  setMuted(m: boolean) {
    this.muted = m;
    Storage.setMuted(m);
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.05);
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'triangle', vol = 0.3, slideTo?: number, delay = 0) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, vol: number, freq: number) {
    if (!this.ctx || !this.master) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }

  boing() { this.tone(220, 0.22, 'sine', 0.35, 440); }
  pop() { this.tone(660, 0.08, 'sine', 0.3, 990); }
  bubble() { this.tone(500 + Math.random() * 300, 0.12, 'sine', 0.12, 1200); }
  plop() { this.tone(300, 0.12, 'sine', 0.3, 180); }
  splash() { this.noise(0.45, 0.5, 1400); this.tone(800, 0.2, 'sine', 0.15, 300); }
  chime() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.18, undefined, i * 0.07)); }
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.2, undefined, i * 0.1)); }
  shutter() { this.noise(0.08, 0.6, 3000); this.tone(1200, 0.05, 'square', 0.08, undefined, 0.08); }
  click() { this.tone(880, 0.05, 'triangle', 0.15); }
  munch() { this.noise(0.06, 0.4, 900); }
  /** Message sent: a soft rising "whoop". */
  send() { this.tone(520, 0.12, 'sine', 0.2, 1040); this.tone(1320, 0.1, 'triangle', 0.12, undefined, 0.1); }
  /** 沐沐's paw tapping a snack. */
  tap() { this.tone(1100, 0.04, 'square', 0.06); this.noise(0.03, 0.2, 2500); }
  whoosh() { this.noise(0.25, 0.25, 600); }

  private ambientTimer: number | null = null;
  private windSrc: AudioBufferSourceNode | null = null;
  /** Evening ambience while sitting: a faint breeze plus a bird now and then. */
  ambientStart() {
    if (!this.ctx || !this.master || this.windSrc) return;
    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let v = 0;
    for (let i = 0; i < len; i++) { v = v * 0.995 + (Math.random() * 2 - 1) * 0.005; d[i] = v * 6; }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    const g = this.ctx.createGain();
    g.gain.value = 0.12;
    src.connect(f).connect(g).connect(this.master);
    src.start();
    this.windSrc = src;
    this.ambientTimer = window.setInterval(() => {
      if (Math.random() < 0.5) {
        const base = 2200 + Math.random() * 900;
        this.tone(base, 0.07, 'sine', 0.05, base * 1.25);
        this.tone(base * 1.1, 0.06, 'sine', 0.04, base * 1.4, 0.12);
      }
    }, 2600);
  }

  ambientStop() {
    this.windSrc?.stop();
    this.windSrc = null;
    if (this.ambientTimer != null) window.clearInterval(this.ambientTimer);
    this.ambientTimer = null;
  }
  /** The school bell at the end of the day: the four-note chime, soft and far away. */
  bell() {
    [659, 523, 587, 392].forEach((f, i) => {
      this.tone(f, 0.9, 'sine', 0.12, undefined, i * 0.42);
      this.tone(f * 2, 0.5, 'sine', 0.03, undefined, i * 0.42);
    });
  }

  /** Wind and far-off voices across a schoolyard: a few soft breaths of noise. */
  schoolyard() {
    this.noise(1.6, 0.05, 500);
    [0.3, 0.9, 1.4].forEach((d) => window.setTimeout(() => this.noise(0.35, 0.025, 1400 + d * 300), d * 1000));
  }

  meow(pitch = 1) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2200;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520 * pitch, t);
    o.frequency.linearRampToValueAtTime(820 * pitch, t + 0.12);
    o.frequency.linearRampToValueAtTime(560 * pitch, t + 0.38);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(f).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.45);
  }

  /** Soft putt-putt engine; level 0..1 follows the car speed. */
  engine(level: number) {
    if (!this.ctx || !this.master) return;
    if (!this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'square';
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 260;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(f).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();
    }
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(38 + level * 30, t, 0.1);
    this.engineGain!.gain.setTargetAtTime(level > 0.01 ? 0.05 + level * 0.04 : 0.015, t, 0.1);
  }

  engineOff() {
    if (this.engineGain && this.ctx) this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
  }

  private startMusic() {
    if (!this.ctx || this.musicTimer != null) return;
    // gentle pentatonic loop: melody (scale degrees) + bass roots
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const melody = [0, 2, 4, 2, 3, -1, 2, -1, 1, 3, 5, 3, 2, -1, 0, -1, 4, 3, 2, 3, 4, -1, 2, -1, 1, 2, 3, 1, 0, -1, -1, -1];
    const bass = [130.81, 130.81, 174.61, 196, 130.81, 110, 174.61, 196];
    const beat = 0.3;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain) return;
      while (this.nextNoteTime < this.ctx.currentTime + 0.4) {
        const m = melody[this.step % melody.length];
        if (m >= 0) this.musicNote(scale[m], beat * 0.9, 'triangle', 0.25, this.nextNoteTime);
        if (this.step % 4 === 0) this.musicNote(bass[Math.floor(this.step / 4) % bass.length], beat * 3.5, 'sine', 0.35, this.nextNoteTime);
        this.nextNoteTime += beat;
        this.step++;
      }
    }, 100);
  }

  private musicNote(freq: number, dur: number, type: OscillatorType, vol: number, t: number) {
    if (!this.ctx || !this.musicGain) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.musicGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}

export const sfx = new Synth();
