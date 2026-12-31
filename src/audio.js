// Every sound is synthesised here; there are no audio files.
import { renderThump, lubDubGap } from './heartsound.js';
const RATE = 48000;
/** An empty recording, filled by fill(samples, channel). */
const record = (seconds, rate, channels, fill) => { const b = new AudioBuffer({ length: Math.round(rate * seconds), numberOfChannels: channels, sampleRate: rate }); for (let k = 0; k < channels; k++) fill(b.getChannelData(k), k); return b; };
export class Sound {
  thumps = { lub: [], dub: [] }; loops = []; #noise;
  get noise() { return (this.#noise ??= record(3, RATE, 1, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; })); }
  #another(kind) { const x = renderThump(kind, RATE); this.thumps[kind].push(record(x.length / RATE, RATE, 1, (d) => d.set(x))); }
  start(context) { try { this.#connect(context ?? new AudioContext()); } catch (e) { this.c = null; throw e; } }
  /** Call after start(). Works out the long sounds one at a time, so the click that started it all is answered at once. */
  async prepare(breathe) {
    for (let n = 1; n <= 5; n++) for (const kind of ['lub', 'dub']) { if (this.thumps[kind].length < n) this.#another(kind); await breathe(); }
    for (const s of this.loops.splice(0)) { s.buffer = this.noise; s.start(); } await breathe();
    const room = record(2.6, this.c.sampleRate, 2, (a) => { for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 3; }); await breathe(); this.verb.buffer = room;
  }
  #connect(c) {
    this.c = c; this.master = new GainNode(c, { gain: 0.8 });
    // Last stage: untouched up to 0.8, then rounded off so the sum of everything can never pass 0.98 and crackle.
    const curve = Float32Array.from({ length: 8193 }, (_, i) => { const x = (i / 4096 - 1) * 4, a = Math.abs(x); return a < 0.8 ? x : Math.sign(x) * (0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18)); });
    const speakers = new GainNode(c, { gain: 0.25 }); speakers.connect(new WaveShaperNode(c, { curve })).connect(c.destination);
    this.master.connect(new DynamicsCompressorNode(c, { threshold: -14, ratio: 8 })).connect(speakers);
    this.bed = new GainNode(c, { gain: 1 }); this.bed.connect(this.master);
    this.chest = new GainNode(c, { gain: (this.volume ?? 1) * 1.5 }); this.chest.connect(new DynamicsCompressorNode(c, { threshold: -3, knee: 2, ratio: 20, attack: 0.002, release: 0.09 })).connect(new GainNode(c, { gain: 0.8 })).connect(speakers);
    this.verb = new ConvolverNode(c); this.verb.connect(new GainNode(c, { gain: 0.45 })).connect(this.master);
    for (const [f, g] of [[36.7, 0.2], [38.9, 0.16], [55.4, 0.05]]) { const o = new OscillatorNode(c, { type: 'sawtooth', frequency: f }); o.connect(new BiquadFilterNode(c, { type: 'lowpass', frequency: 130 })).connect(new GainNode(c, { gain: g })).connect(this.bed); o.start(); }
    const air = new AudioBufferSourceNode(c, { loop: true }); air.connect(new BiquadFilterNode(c, { type: 'bandpass', frequency: 240, Q: 0.6 })).connect(new GainNode(c, { gain: 0.045 })).connect(this.bed);
    this.dread = new GainNode(c, { gain: 0 }); this.dread.connect(this.master);
    for (const f of [92, 97.5, 138, 146.5]) { const o = new OscillatorNode(c, { type: 'sawtooth', frequency: f }); o.connect(new BiquadFilterNode(c, { type: 'lowpass', frequency: 700 })).connect(new GainNode(c, { gain: 0.05 })).connect(this.dread); o.start(); }
    this.beastPan = this.#panner(); this.beastPan.connect(this.master); this.beastPan.connect(this.verb);
    this.breath = new GainNode(c, { gain: 0 }); this.breath.connect(this.beastPan);
    const br = new AudioBufferSourceNode(c, { loop: true, playbackRate: 0.5 }); br.connect(new BiquadFilterNode(c, { type: 'bandpass', frequency: 420, Q: 2.5 })).connect(this.breath); this.loops = [air, br];
  }
  #panner(p) { const n = new PannerNode(this.c, { panningModel: 'HRTF', distanceModel: 'exponential', refDistance: 2.2, rolloffFactor: 1.5 }); if (p) this.place(n, p); return n; }
  place(n, p) { if (!n) return; n.positionX.value = p.x; n.positionY.value = p.y ?? 1.5; n.positionZ.value = p.z; }
  /** Move the player's ears. Tiny moves are skipped, because each one makes the browser work out every direction again. */
  listener(p, f) {
    if (!this.c) return; const now = performance.now(), v = [p.x, p.y, p.z, f.x, f.y, f.z], was = this.ears; if (was && (now - was.now < 30 || v.every((x, i) => Math.abs(x - was.v[i]) < 0.008))) return; this.ears = { now, v };
    const l = this.c.listener; if (!l.positionX) { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); return; } // Firefox
    l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z;
  }
  /** A place in the building. All the parts of one sound share it, which costs far less than one place for each. */
  #out(at) { if (!at) return this.master; const t = this.c.currentTime, s = this.spot; if (s?.at === at && s.t === t) return s.p; const p = this.#panner(at); p.connect(this.master); p.connect(this.verb); this.spot = { at, t, p }; return p; }
  tone(freq, end, dur, gain, { type = 'sine', at, delay = 0 } = {}) {
    if (!this.c) return; const t = this.c.currentTime + delay, o = new OscillatorNode(this.c, { type, frequency: freq }), g = new GainNode(this.c, { gain: 0 });
    o.frequency.exponentialRampToValueAtTime(end, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.#out(at)); o.start(t); o.stop(t + dur + 0.05);
  }
  hiss(freq, dur, gain, { q = 1, type = 'bandpass', at, delay = 0, attack = 0.005 } = {}) {
    if (!this.c) return; const t = this.c.currentTime + delay, s = new AudioBufferSourceNode(this.c, { buffer: this.noise, loop: true }), g = new GainNode(this.c, { gain: 0 });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(new BiquadFilterNode(this.c, { type, frequency: freq, Q: q })).connect(g).connect(this.#out(at)); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
  }
  /** The player's own heart: separate channel, so nothing else can squash it. */
  heartbeat(fear, bpm = 72) {
    if (!this.c) return; const t = this.c.currentTime, level = (0.62 + fear * 0.38) * (0.95 + Math.random() * 0.1);
    this.#thump('lub', t, level, 1 + fear * 0.07, this.chest); this.#thump('dub', t + lubDubGap(bpm), level * (0.68 + fear * 0.16), 1 + fear * 0.07, this.chest);
  }
  #thump(kind, t, level, speed, out) { const set = this.thumps[kind]; if (!set.length) this.#another(kind); const s = new AudioBufferSourceNode(this.c, { buffer: set[(Math.random() * set.length) | 0], playbackRate: speed * (0.985 + Math.random() * 0.03) }), g = new GainNode(this.c, { gain: level }); s.connect(g).connect(out); s.start(t); }
  set heartVolume(v) { this.volume = v; if (this.chest) this.chest.gain.setTargetAtTime(v * 1.5, this.c.currentTime, 0.03); }
  step(loud, at) { this.hiss(170 + Math.random() * 60, 0.13, loud, { type: 'lowpass', at }); this.hiss(1900, 0.04, loud * 0.16, { at }); }
  beastStep(at, chase) { this.tone(72, 30, 0.24, chase ? 1.3 : 0.85, { at }); this.hiss(650, 0.12, 0.35, { at }); }
  click(at) { const n = 3 + ((Math.random() * 6) | 0); for (let i = 0; i < n; i++) this.hiss(1500 + Math.random() * 900, 0.03, 0.8, { q: 7, at, delay: i * (0.05 + Math.random() * 0.03) }); }
  whisper(at) { for (let i = 0; i < 13; i++) this.hiss(1300 + Math.random() * 2600, 0.12 + Math.random() * 0.15, 0.5, { q: 4, at, delay: i * 0.17 + Math.random() * 0.06, attack: 0.04 }); }
  bang(at) { this.tone(95, 28, 0.9, 1.1, { at }); for (const f of [311, 467, 733, 1190]) this.tone(f, f * 0.98, 1.2, 0.16, { type: 'triangle', at }); this.hiss(900, 0.35, 0.9, { at, q: 0.5 }); }
  stinger() { for (const f of [233, 247, 349, 370, 523, 554]) this.tone(f, f * 1.06, 1.5, 0.09, { type: 'sawtooth' }); this.tone(60, 25, 1.4, 0.8); this.hiss(2400, 0.7, 0.35, { q: 0.4 }); }
  roar(at) { for (const f of [61, 83, 117, 173]) this.tone(f * 1.8, f * 0.7, 1.7, 0.45, { type: 'sawtooth', at }); this.hiss(700, 1.6, 1, { at, q: 0.7, attack: 0.12 }); }
  scream(k = 1) { for (const [f, d] of [[620, 0], [663, 0.02], [931, 0.05], [1287, 0.04]]) { this.tone(f, f * 1.9, 0.35, 0.13 * k, { type: 'sawtooth', delay: d }); this.tone(f * 1.9, f * 0.6, 1.1, 0.13 * k, { type: 'sawtooth', delay: d + 0.33 }); } this.hiss(3100, 1.3, 0.7 * k, { q: 1.6, attack: 0.05 }); }
  crack(at) { for (let i = 0; i < 4; i++) this.hiss(700 + Math.random() * 1900, 0.035, 1.1, { q: 5, at, delay: i * 0.022 + Math.random() * 0.012 }); this.tone(140, 60, 0.09, 0.5, { at }); }
  omen() { this.tone(52, 49, 1.5, 0.3, { type: 'triangle' }); this.hiss(210, 1.2, 0.16, { q: 3, attack: 0.5 }); }
  /** Off-screen life of the building: medium volume, no visible source. */
  unseen(at, k) {
    const v = 0.45 + k * 0.35; switch ((Math.random() * 6) | 0) {
      case 0: for (let i = 0; i < 5; i++) this.hiss(240 + i * 25, 0.4, v, { at, q: 5, attack: 0.18, delay: i * 0.42 }); break; // something dragged
      case 1: for (const d of [0, 0.4, 0.8]) this.tone(125, 70, 0.14, v, { at, delay: d }); break; // three knocks
      case 2: this.tone(310, 205, 1.7, v * 0.28, { type: 'sawtooth', at }); this.tone(317, 212, 1.7, v * 0.28, { type: 'sawtooth', at }); break; // hinge
      case 3: [392, 370, 440, 349].forEach((f, i) => this.tone(f, f * 0.985, 0.7, v * 0.22, { at, delay: i * 0.62 })); break; // someone humming
      case 4: for (let i = 0; i < 9; i++) this.hiss(2100, 0.03, v, { q: 6, at, delay: i * 0.075 }); break; // small feet
      default: this.tone(68, 44, 2.1, v, { at }); this.hiss(330, 1.8, v * 0.6, { at, q: 1.5, attack: 0.7 }); // a long breath
    }
  }
  splash(loud, at) { this.hiss(520 + Math.random() * 200, 0.28, loud, { at, q: 0.8, attack: 0.02 }); this.hiss(1700 + Math.random() * 900, 0.2, loud * 0.45, { at, q: 1.2, delay: 0.04, attack: 0.02 }); for (let i = 0; i < 3; i++) this.tone(500 + Math.random() * 700, 900 + Math.random() * 500, 0.05, loud * 0.14, { at, delay: 0.1 + Math.random() * 0.2 }); }
  flesh(at, opening) { this.hiss(opening ? 330 : 240, 0.7, 0.9, { at, q: 2.5, attack: 0.15 }); this.tone(opening ? 60 : 95, opening ? 95 : 48, 0.6, 0.6, { at }); for (let i = 0; i < 5; i++) this.hiss(900 + Math.random() * 900, 0.05, 0.4, { at, q: 5, delay: 0.1 + Math.random() * 0.5 }); }
  drip(at) { this.tone(900 + Math.random() * 500, 380, 0.07, 0.35, { at }); this.hiss(420, 0.16, 0.25, { at, q: 2 }); }
  thud(at) { this.tone(88, 26, 0.5, 1.5, { at }); this.hiss(500, 0.3, 1, { at }); this.click(at); }
  decoyBeat(at) { if (!this.c) return; const out = this.#out(at), t = this.c.currentTime; this.#thump('lub', t, 1.5, 1.25, out); this.#thump('dub', t + 0.2, 1.1, 1.25, out); }
  glass(at) { for (let i = 0; i < 9; i++) this.tone(1800 + Math.random() * 3500, 1500, 0.12 + Math.random() * 0.2, 0.22, { type: 'triangle', at, delay: Math.random() * 0.12 }); this.hiss(5200, 0.25, 0.8, { at }); }
  medal() { [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.9, 0.11, { type: 'triangle', delay: i * 0.11 })); }
  pickup() { this.tone(420, 840, 0.3, 0.16, { type: 'triangle' }); this.hiss(3000, 0.12, 0.16); }
  locker() { this.hiss(500, 0.25, 0.45); this.tone(190, 140, 0.45, 0.16, { type: 'triangle' }); }
  power() { this.tone(30, 118, 2.2, 0.4, { type: 'sawtooth' }); }
  /** Glide to a volume. Asking again for nearly the same volume does nothing, so it is safe to call on every frame. */
  ramp(node, v, s = 0.4) { if (!this.c || node.aim === v || (v && Math.abs(node.aim - v) < 0.03)) return; node.aim = v; node.gain.setTargetAtTime(v, this.c.currentTime, s); }
}
