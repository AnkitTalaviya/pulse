// What the creature knows, remembers and plans. No DOM, so `npm test` can cover it.
import { DIRS, SCARES, distances } from './logic.js';
import { LAST } from './floors.js';

export const TACTICS = { roam: 'wandering your usual routes', stalk: 'following you in silence', ambush: 'waiting near what you need', cutoff: 'getting ahead of you' };
const blank = () => ({ v: 1, runs: 0, escapes: 0, deaths: 0, hides: 0, floor: 0, cleared: 0, calm: [], tactics: {}, scares: {} });
const tidy = (o, keys) => Object.fromEntries(keys.filter((k) => Number.isFinite(o?.[k]?.n) && Number.isFinite(o[k].sum)).map((k) => [k, { n: o[k].n, sum: o[k].sum }]));

export class Mind {
  constructor(saved, rand = Math.random) {
    this.rand = rand; this.mem = blank();
    if (saved?.v === 1) { for (const k of ['runs', 'escapes', 'deaths', 'hides', 'cleared']) if (Number.isFinite(saved[k])) this.mem[k] = saved[k]; this.mem.floor = Math.min(LAST, Math.max(0, Number.isInteger(saved.floor) ? saved.floor : this.mem.escapes ? 1 : 0)); if (Array.isArray(saved.calm)) this.mem.calm = saved.calm.filter((x) => x > 0 && x < 600).slice(-20); this.mem.tactics = tidy(saved.tactics, Object.keys(TACTICS)); this.mem.scares = tidy(saved.scares, Object.keys(SCARES)); }
    this.begin();
  }
  /** A new floor of the same climb: forget the place, keep the player. */
  climb(depth) { const { calmNow, hidesNow, used } = this; this.begin(); Object.assign(this, { calmNow, hidesNow, used, depth }); }
  begin() { this.depth = 0; this.phase = 'build'; this.calmNow = []; this.heat = new Map(); this.hidesNow = 0; this.panic = 0; this.ease = 0; this.reliefUntil = -1; this.cell = null; this.heading = null; this.used = {}; }
  /** Call regularly with where the player is and how they feel. */
  observe(cell, fear, t, dt, chased) {
    if (!this.cell || cell.x !== this.cell.x || cell.z !== this.cell.z) {
      if (this.cell) this.heading = [Math.sign(cell.x - this.cell.x), Math.sign(cell.z - this.cell.z)];
      this.cell = { ...cell }; const k = cell.x + ',' + cell.z; this.heat.set(k, (this.heat.get(k) ?? 0) + 1);
    }
    this.panic = fear > 0.7 ? this.panic + dt : Math.max(0, this.panic - dt * 2); this.ease = fear < 0.25 && !chased ? this.ease + dt : 0;
    if (this.panic > 50 && !chased) { this.reliefUntil = t + 25; this.panic = 0; }
  }
  /** relief: let them recover. press: too comfortable. */
  mood(t) { return t < this.reliefUntil || this.phase === 'relax' ? 'relief' : this.ease > 55 ? 'press' : 'normal'; }
  /** Seconds the player took to settle after a fright. */
  settled(s) { this.calmNow.push(s); }
  hid() { this.hidesNow++; this.mem.hides++; }
  /** How strongly it suspects lockers, 0..0.85. */
  lockerHunch() { return Math.min(0.85, this.hidesNow * 0.16 + (this.mem.runs ? Math.min(0.3, (this.mem.hides / this.mem.runs) * 0.06) : 0)); }
  /** How often it uses its cleverer tactics. Grows as you escape, shrinks as you die. */
  get cunning() { return Math.min(1, Math.max(0.12, 0.3 + this.mem.escapes * 0.14 - this.mem.deaths * 0.05 + this.depth * 0.07)); }
  mercy(t, s = 30) { this.reliefUntil = Math.max(this.reliefUntil, t + s); }
  score(k) { const s = this.mem.tactics[k]; return s?.n ? s.sum / s.n : null; }
  choose(t) {
    const mood = this.mood(t); if (mood === 'relief') return 'roam';
    const keys = Object.keys(TACTICS), w = keys.map((k) => Math.exp(Math.max(-6, Math.min(10, this.score(k) ?? 3)) / 4) * (k === 'roam' ? 1.6 : this.cunning * (mood === 'press' ? 1.5 : 1)) * (k === this.lastTactic ? 0.45 : 1));
    let r = this.rand() * w.reduce((a, b) => a + b, 0), pick = keys.at(-1); for (let i = 0; i < keys.length; i++) if ((r -= w[i]) <= 0) { pick = keys[i]; break; }
    this.lastTactic = pick; this.used[pick] = (this.used[pick] ?? 0) + 1; return pick;
  }
  /** Fade old lessons so it keeps up when the player changes. */
  learn(k, rise) { const s = (this.mem.tactics[k] ??= { n: 0, sum: 0 }); s.n = s.n * 0.85 + 1; s.sum = s.sum * 0.85 + rise; }
  predict(level, from, steps = 5) {
    let c = { ...from }, h = this.heading; if (!h) return c;
    for (let i = 0; i < steps; i++) {
      const o = DIRS.filter(([x, z]) => level.grid[c.z + z][c.x + x] === 0 && !(x === -h[0] && z === -h[1])); if (!o.length) break;
      const score = ([x, z]) => (x === h[0] && z === h[1] ? 2 : 0) + Math.min(2, (this.heat.get(c.x + x + ',' + (c.z + z)) ?? 0) * 0.4);
      h = o.reduce((a, b) => (score(b) > score(a) ? b : a)); c = { x: c.x + h[0], z: c.z + h[1] };
    }
    return c;
  }
  target(level, tactic, { me, beast, fear, goals, t }) {
    const d = distances(level, me), pick = (list) => { const w = list.map((c) => 1 + Math.min(4, this.heat.get(c.x + ',' + c.z) ?? 0)); let r = this.rand() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < list.length; i++) if ((r -= w[i]) <= 0) return list[i]; return list.at(-1); };
    const ring = (a, b) => level.cells.filter((c) => d[c.z][c.x] >= a && d[c.z][c.x] <= b);
    if (this.mood(t) === 'relief') return pick(ring(9, 99));
    if (tactic === 'stalk') { const e = distances(level, beast), o = ring(4, 6); if (o.length) return o.reduce((a, b) => (e[b.z][b.x] < e[a.z][a.x] ? b : a)); }
    if (tactic === 'ambush' && goals.length) { const goal = goals.reduce((a, b) => (d[b.z][b.x] < d[a.z][a.x] ? b : a)), e = distances(level, goal), o = level.cells.filter((c) => e[c.z][c.x] >= 2 && e[c.z][c.x] <= 3 && d[c.z][c.x] >= 3); if (o.length) return pick(o); }
    if (tactic === 'cutoff') { const c = this.predict(level, me); if (d[c.z][c.x] >= 3) return c; }
    return pick(ring(7 - fear * 5, 15 - fear * 7));
  }
  end(how, scares) {
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length; this.calmFact = null;
    if (this.calmNow.length) { const now = avg(this.calmNow), old = this.mem.calm.length ? avg(this.mem.calm.slice(-5)) : null; this.calmFact = `You settled about ${Math.round(now)} seconds after a fright${old === null ? '.' : now < old * 0.9 ? `, faster than your usual ${Math.round(old)}.` : now > old * 1.1 ? `, slower than your usual ${Math.round(old)}.` : ', about the same as usual.'}`; this.mem.calm = [...this.mem.calm, now].slice(-20); }
    this.mem.runs++; if (how === 'escaped') this.mem.escapes++; if (how === 'dead') this.mem.deaths++; for (const k in scares) if (scares[k].n) { const s = Math.min(1, 4 / scares[k].n); this.mem.scares[k] = { n: scares[k].n * s, sum: scares[k].sum * s }; } }
  /** True statements only: used by the voice and the end screen. */
  facts() {
    const f = [], best = Object.keys(TACTICS).filter((k) => this.score(k) > 1).sort((a, b) => this.score(b) - this.score(a))[0];
    if (this.calmFact) f.push(this.calmFact);
    if (this.hidesNow) f.push(`You hid in lockers ${this.hidesNow} time${this.hidesNow > 1 ? 's' : ''} this run.`);
    const [cell, n] = [...this.heat].sort((a, b) => b[1] - a[1])[0] ?? []; if (cell && n >= 4) f.push(`You passed through the same spot ${n} times.`);
    if (best) f.push(`Your pulse rises most when it is ${TACTICS[best]}.`);
    if (this.mem.runs) f.push(`It has hunted you ${this.mem.runs} time${this.mem.runs > 1 ? 's' : ''} before. You escaped ${this.mem.escapes}.`);
    return f;
  }
}
