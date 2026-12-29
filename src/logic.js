// Pure game logic. No DOM, no three.js, so `npm test` can cover it.

/** Parse a Bluetooth Heart Rate Measurement characteristic (0x2A37). */
export function parseHeartRate(view) {
  const flags = view.getUint8(0);
  const bpm = flags & 1 ? view.getUint16(1, true) : view.getUint8(1);
  const contactSupported = !!(flags & 4);
  // Some monitors also send the exact time between beats, in 1/1024 s.
  const beats = []; if (flags & 16) for (let i = 1 + (flags & 1 ? 2 : 1) + (flags & 8 ? 2 : 0); i + 1 < view.byteLength; i += 2) beats.push(view.getUint16(i, true) / 1024);
  return { bpm, contact: contactSupported ? !!(flags & 2) : true, beats };
}

/** One clock for everything that beats. Uses measured beat-to-beat times when there are any, else the measured rate. */
export class BeatClock {
  constructor() { this.phase = 0; this.queue = []; this.gap = null; }
  add(beats, bpm) { this.queue.push(...beats.filter((s) => s > 0.25 && s < 2.2 && Math.abs(s * bpm / 60 - 1) < 0.35)); if (this.queue.length > 3) this.queue.splice(0, this.queue.length - 3); } // never fall far behind
  step(dt, bpm) { this.phase += dt / (this.gap ?? 60 / bpm); if (this.phase < 1) return false; this.phase %= 1; this.gap = this.queue.shift() ?? null; return true; }
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const median = (a) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Turns raw bpm samples into a personal 0..1 fear level. */
export class HeartModel {
  constructor() { this.samples = []; this.recent = []; this.baseline = this.resting = 72; this.range = 22; this.smooth = null; }
  push(bpm, t) {
    if (!(bpm >= 30 && bpm <= 230)) return false;
    this.samples.push({ t, bpm });
    this.smooth = this.smooth === null ? bpm : this.smooth + (bpm - this.smooth) * 0.45;
    // People react differently: shrink or grow the scale toward what this player shows.
    this.range = Math.max(this.range, Math.min(45, (this.smooth - this.baseline) * 0.95));
    // Resting pulse drifts over a session. Follow the lowest recent readings, slowly, so fear never sticks at 0 or 1.
    this.recent.push(bpm); if (this.recent.length > 90) this.recent.shift();
    if (this.recent.length >= 60) { const low = [...this.recent].sort((a, b) => a - b)[(this.recent.length * 0.15) | 0]; this.baseline = clamp(this.baseline + (low - this.baseline) * 0.012, this.resting - 15, this.resting + 15); }
    return true;
  }
  calibrate(values) {
    if (values.length) this.baseline = median(values);
    this.resting = this.baseline; this.range = 14; this.smooth = this.baseline;
  }
  get bpm() { return this.smooth ?? this.baseline; }
  get fear() { return clamp((this.bpm - this.baseline) / this.range); }
  windowStat(from, to) {
    const v = this.samples.filter((s) => s.t >= from && s.t <= to).map((s) => s.bpm);
    return v.length ? { mean: v.reduce((a, b) => a + b, 0) / v.length, max: Math.max(...v), min: Math.min(...v), n: v.length } : null;
  }
}

/** Stand-in pulse for playing without the band. */
export class SimulatedHeart {
  constructor(rest = 70) { this.rest = rest; this.arousal = 0; }
  jolt(x) { this.arousal = Math.min(1.1, this.arousal + x); }
  step(dt, { exertion = 0, calm = false }) {
    this.arousal = Math.max(0, this.arousal - dt * (calm ? 0.05 : 0.018));
    this.arousal = Math.min(1.1, this.arousal + exertion * dt * 0.035);
    return this.rest + this.arousal * 48 + (Math.random() - 0.5) * 2;
  }
}

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** Looping maze with rooms. grid[z][x]: 1 = wall, 0 = floor. */
export function makeLevel(seed, size = 19, { rooms = 5, gates = 0 } = {}) {
  const R = rng(seed);
  const grid = Array.from({ length: size }, () => Array(size).fill(1));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const stack = [[1, 1]]; grid[1][1] = 0;
  while (stack.length) {
    const [x, z] = stack.at(-1);
    const next = shuffle([...DIRS]).find(([dx, dz]) => grid[z + dz * 2]?.[x + dx * 2] === 1);
    if (!next) { stack.pop(); continue; }
    grid[z + next[1]][x + next[0]] = 0; grid[z + next[1] * 2][x + next[0] * 2] = 0;
    stack.push([x + next[0] * 2, z + next[1] * 2]);
  }
  const inside = (x, z) => x > 0 && z > 0 && x < size - 1 && z < size - 1;
  const exits = (x, z) => DIRS.filter(([dx, dz]) => grid[z + dz][x + dx] === 0).length;
  // Dead ends are unfair when something is chasing you: open them into loops.
  for (let z = 1; z < size; z += 2) for (let x = 1; x < size; x += 2) {
    if ((x === 1 && z === 1) || exits(x, z) > 1) continue;
    const d = shuffle([...DIRS]).find(([dx, dz]) => inside(x + dx, z + dz) && grid[z + dz][x + dx] === 1);
    if (d) grid[z + d[1]][x + d[0]] = 0;
  }
  for (let i = 0; i < rooms; i++) {
    const x0 = 3 + 2 * ((R() * ((size - 7) / 2)) | 0), z0 = 3 + 2 * ((R() * ((size - 7) / 2)) | 0);
    for (let z = z0; z < z0 + 3; z++) for (let x = x0; x < x0 + 3; x++) if (inside(x, z)) grid[z][x] = 0;
  }
  const level = { grid, size, start: { x: 1, z: 1 }, fuses: [], lockers: [], lamps: [] };
  const fromStart = distances(level, level.start);
  const cells = [];
  for (let z = 1; z < size - 1; z++) for (let x = 1; x < size - 1; x++) if (!grid[z][x]) cells.push({ x, z, d: fromStart[z][x] });
  level.cells = cells;
  level.creature = cells.reduce((a, b) => (b.d > a.d ? b : a));
  // Fuses: far from the start and far from each other.
  const picked = [level.start];
  for (let i = 0; i < 3; i++) {
    const maps = picked.map((p) => distances(level, p));
    const best = cells.reduce((a, c) => { const s = Math.min(...maps.map((m) => m[c.z][c.x])) + R() * 2; return s > a.s ? { s, c } : a; }, { s: -1 }).c;
    picked.push(best); level.fuses.push({ x: best.x, z: best.z });
  }
  const used = new Set(picked.map((p) => p.x + ',' + p.z));
  for (const c of shuffle([...cells])) {
    if (level.lockers.length >= 16) break;
    if (used.has(c.x + ',' + c.z) || level.lockers.some((l) => Math.abs(l.x - c.x) + Math.abs(l.z - c.z) < 3)) continue;
    const wall = shuffle([...DIRS]).find(([dx, dz]) => grid[c.z + dz][c.x + dx] === 1 && grid[c.z - dz][c.x - dx] === 0)
      ?? DIRS.find(([dx, dz]) => grid[c.z + dz][c.x + dx] === 1);
    if (wall) level.lockers.push({ x: c.x, z: c.z, dx: wall[0], dz: wall[1] });
  }
  for (const c of shuffle([...cells])) if (!level.lamps.some((l) => Math.abs(l.x - c.x) + Math.abs(l.z - c.z) < 4)) level.lamps.push({ x: c.x, z: c.z, dead: R() < 0.35 });
  // Living walls: always shortcuts, never the only way, so a frightened player can still reach everything.
  level.gates = []; const wall = [];
  if (gates) for (let z = 1; z < size - 1; z++) for (let x = 1; x < size - 1; x++) if (grid[z][x]) for (const [dx, dz] of [[1, 0], [0, 1]])
    if (!grid[z + dz][x + dx] && !grid[z - dz][x - dx] && grid[z + dx][x + dz] && grid[z - dx][x - dz] && !level.lockers.some((l) => l.x + l.dx === x && l.z + l.dz === z)) wall.push({ x, z, dx, dz });
  for (const w of shuffle(wall)) if (level.gates.length < gates && !level.gates.some((q) => Math.abs(q.x - w.x) + Math.abs(q.z - w.z) < 4) && distances(level, { x: w.x - w.dx, z: w.z - w.dz })[w.z + w.dz][w.x + w.dx] >= 6) level.gates.push(w);
  return level;
}

/** Walking distance, in cells, from `from` to everywhere. */
export function distances({ grid, size }, from) {
  const out = Array.from({ length: size }, () => Array(size).fill(Infinity));
  const q = [[from.x, from.z]]; out[from.z][from.x] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, z] = q[i];
    for (const [dx, dz] of DIRS) if (grid[z + dz]?.[x + dx] === 0 && out[z + dz][x + dx] === Infinity) { out[z + dz][x + dx] = out[z][x] + 1; q.push([x + dx, z + dz]); }
  }
  return out;
}
export function nextStep(level, from, to) {
  const d = distances(level, to); let best = from, bd = d[from.z][from.x];
  for (const [dx, dz] of DIRS) { const v = d[from.z + dz]?.[from.x + dx]; if (v < bd) { bd = v; best = { x: from.x + dx, z: from.z + dz }; } }
  return best;
}

/** How far away, in cells of walking distance, the creature can hear the player. */
export function hearingRadius({ fear, move, hidden, wet }) {
  if (hidden) return Math.max(0, fear - 0.25) * 3.8; // a calm heart in a locker is silent
  return Math.max(1.2 + fear * 6.5, { still: 0, crouch: 1.1, walk: 2.3, sprint: 6, ...wet }[move]);
}

export const SCARES = { whisper: 'Whispers', darkness: 'Darkness', footsteps: 'Footsteps behind you', silence: 'Silence, then noise', figure: 'The figure' };

/** Learns how strongly each scare moves this player's pulse, then aims for "just right": enjoyable fear is a jolt, not a flood. */
export class FearDirector {
  constructor(rand = Math.random, known = {}) {
    this.rand = rand; this.next = 28; this.pending = [];
    this.stats = Object.fromEntries(Object.keys(SCARES).map((k) => [k, { n: known[k]?.n ?? 0, sum: known[k]?.sum ?? 0 }]));
    this.last = null;
  }
  score(k) { const s = this.stats[k]; return s.n ? s.sum / s.n : null; }
  favourite() {
    const known = Object.keys(this.stats).filter((k) => this.stats[k].n && this.score(k) > 0);
    return known.length ? known.reduce((a, b) => (this.score(b) > this.score(a) ? b : a)) : null;
  }
  /** 1 at the target jolt, falling off when a scare is too weak or too much. */
  fit(k, aim) { const s = this.score(k); return s === null ? 0.7 : 0.08 + Math.exp(-(((s - aim) / (aim * 0.75)) ** 2)); }
  choose(aim = 9) {
    const keys = Object.keys(this.stats), fresh = keys.filter((k) => !this.stats[k].n && k !== this.last && !this.pending.some((p) => p.kind === k));
    if (fresh.length && this.rand() < 0.8) return fresh[(this.rand() * fresh.length) | 0];
    const pool = keys.filter((k) => k !== this.last || this.rand() < 0.3);
    const w = pool.map((k) => this.fit(k, aim)); let r = this.rand() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) if ((r -= w[i]) <= 0) return pool[i];
    return pool.at(-1) ?? keys[0];
  }
  /** Returns a scare to play now, or null. `busy` holds back during chases. */
  update(t, heart, busy) {
    // Wrist sensors lag, so judge each scare on the 3-16 seconds after it.
    this.pending = this.pending.filter((p) => {
      if (t < p.t + 16) return true;
      const before = heart.windowStat(p.t - 8, p.t + 1), after = heart.windowStat(p.t + 3, p.t + 16);
      // A braced body can slow its heart before it races, so a clear dip counts as a reaction too.
      if (before && after && !p.spoiled) { const rise = after.max - before.mean, dip = before.mean - after.min; p.event.rise = Math.round(rise); const s = this.stats[p.kind]; s.n++; s.sum += Math.max(rise, dip * 0.7); }
      return false;
    });
    if (busy) { this.pending.forEach((p) => (p.spoiled = true)); this.next = Math.max(this.next, t + 12); return null; }
    if (t < this.next) return null;
    const kind = this.choose(heart.range * 0.45); this.last = kind; this.next = t + 20 + this.rand() * 26;
    // Half the scares announce themselves. The other half do not.
    const delay = this.rand() < 0.5 ? 1.6 + this.rand() * 3 : 0, event = { t: t + delay, delay, kind, label: SCARES[kind], rise: null }; this.pending.push({ t: t + delay, kind, event });
    return event;
  }
}

export const key = (c) => c.x + ',' + c.z;
/** Add what can be seen from a cell (straight down each corridor) to the player's map. */
export function reveal(level, c, seen, reach = 3) {
  seen.add(key(c));
  for (const [dx, dz] of DIRS) for (let i = 1; i <= reach && level.grid[c.z + dz * i]?.[c.x + dx * i] === 0; i++) seen.add(key({ x: c.x + dx * i, z: c.z + dz * i }));
}
/** First step toward the nearest place not on the map yet, or null when all of it is known. */
export function wayToUnexplored(level, from, seen) {
  const d = distances(level, from), goal = level.cells.filter((c) => !seen.has(key(c))).reduce((a, b) => (!a || d[b.z][b.x] < d[a.z][a.x] ? b : a), null);
  return goal && nextStep(level, from, goal);
}
