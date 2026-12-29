import { parseHeartRate } from './logic.js';

const within = (promise, ms, what) => { let id; return Promise.race([promise, new Promise((_, no) => { id = setTimeout(() => no(new Error(`${what} timed out`)), ms); })]).finally(() => clearTimeout(id)); };

/** Live heart rate from any Bluetooth LE monitor that broadcasts the standard service. */
export class HeartBand extends EventTarget {
  lastAt = 0; bpm = 0; packets = 0; drops = 0; restarts = 0; problem = '';
  // Keep the characteristic referenced: Chrome may garbage-collect it otherwise, and notifications silently stop.
  device = null; channel = null; #busy = false; #subscribedAt = 0; #onDrop; #onValue;
  static get supported() { return !!navigator.bluetooth; }
  constructor() {
    super();
    this.#onDrop = () => { this.drops++; this.dispatchEvent(new Event('lost')); this.#recover(); };
    this.#onValue = (e) => {
      const { bpm, beats } = parseHeartRate(e.target.value); this.packets++;
      if (bpm < 30 || bpm > 230) { this.problem = `unusable reading (${bpm})`; return; }
      this.bpm = bpm; this.lastAt = performance.now(); this.problem = '';
      this.dispatchEvent(new CustomEvent('beat', { detail: { bpm, beats } }));
    };
    // Still connected but silent: restart the stream.
    setInterval(() => { if (this.device && this.#subscribedAt && performance.now() - Math.max(this.lastAt, this.#subscribedAt) > 8000) this.#recover(); }, 2000);
  }
  async connect(showAll = false) {
    const options = showAll ? { acceptAllDevices: true, optionalServices: ['heart_rate'] } : { filters: [{ services: ['heart_rate'] }] };
    const device = await navigator.bluetooth.requestDevice(options);
    if (this.device !== device) { this.device?.removeEventListener('gattserverdisconnected', this.#onDrop); device.addEventListener('gattserverdisconnected', this.#onDrop); }
    this.device = device; this.lastAt = 0; this.packets = this.drops = this.restarts = 0; this.problem = '';
    this.#busy = true; try { await this.#subscribe(); } finally { this.#busy = false; }
  }
  async #subscribe() {
    const gatt = await within(this.device.gatt.connect(), 15000, 'Connecting');
    const service = await within(gatt.getPrimaryService('heart_rate'), 10000, 'Finding the heart rate service');
    const ch = await within(service.getCharacteristic('heart_rate_measurement'), 10000, 'Finding the heart rate stream');
    this.channel?.removeEventListener('characteristicvaluechanged', this.#onValue);
    this.channel = ch; ch.addEventListener('characteristicvaluechanged', this.#onValue);
    await within(ch.startNotifications(), 10000, 'Starting the heart rate stream');
    this.#subscribedAt = performance.now(); this.dispatchEvent(new Event('connected'));
  }
  async #recover() {
    if (this.#busy || !this.device) return;
    this.#busy = true;
    try { this.restarts++; await this.#subscribe(); } catch (e) { this.problem = e.message; this.#subscribedAt = performance.now() - 5000; } finally { this.#busy = false; }
  }
  get age() { return this.lastAt ? (performance.now() - this.lastAt) / 1000 : Infinity; }
  get live() { return this.age < 15; }
  get details() { return `${this.packets} readings, last ${this.lastAt ? Math.round(this.age) + 's ago' : 'never'}, ${this.drops} disconnects, ${this.restarts} restarts${this.problem ? ', ' + this.problem : ''}`; }
}
