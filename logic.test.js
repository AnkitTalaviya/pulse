import test from 'node:test';
import assert from 'node:assert/strict';
import { Mind, TACTICS } from './src/mind.js';
import { Pacing, TWISTS, chooseTwist } from './src/pacing.js';
import { Writer } from './src/lines.js';
import { chooseModel } from './src/voice.js';
import * as L from './src/logic.js';
const dv = (...b) => new DataView(Uint8Array.from(b).buffer);
test('parses 8-bit, 16-bit and no-contact heart rate packets', () => {
  assert.deepEqual(L.parseHeartRate(dv(0, 72)), { bpm: 72, contact: true, beats: [] });
  assert.deepEqual(L.parseHeartRate(dv(1, 0x2c, 1)), { bpm: 300, contact: true, beats: [] });
  assert.equal(L.parseHeartRate(dv(4, 80)).contact, false);
});
test('fear is personal and bounded; junk samples are rejected', () => {
  const h = new L.HeartModel(); h.calibrate([60, 61, 62]); assert.equal(h.baseline, 61); assert.equal(h.fear, 0);
  assert.equal(h.push(0, 1), false);
  for (let i = 0; i < 20; i++) h.push(110, i); assert.ok(h.fear > 0.9 && h.fear <= 1);
  for (let i = 0; i < 30; i++) h.push(61, 20 + i); assert.ok(h.fear < 0.05);
});
test('300 levels: everything reachable, 3 distinct fuses, valid lockers', () => {
  for (let s = 0; s < 300; s++) {
    const l = L.makeLevel(s), d = L.distances(l, l.start);
    assert.ok(l.cells.every((c) => d[c.z][c.x] < Infinity));
    assert.equal(new Set(l.fuses.map((f) => f.x + ',' + f.z)).size, 3);
    assert.ok(l.fuses.every((f) => d[f.z][f.x] > 5)); assert.ok(l.lockers.length >= 8, `seed ${s}: ${l.lockers.length}`);
    for (const k of l.lockers) { assert.equal(l.grid[k.z][k.x], 0); assert.equal(l.grid[k.z + k.dz][k.x + k.dx], 1); }
    let p = l.creature, n = 0; while ((p.x !== 1 || p.z !== 1) && n++ < 400) p = L.nextStep(l, p, l.start); assert.ok(n < 400);
  }
});
test('calm hides you, panic betrays you', () => {
  const r = (fear, move, hidden) => L.hearingRadius({ fear, move, hidden });
  assert.ok(r(0, 'still') < r(1, 'still')); assert.ok(r(1, 'still', true) < r(1, 'still')); assert.ok(r(0, 'still', true) < 1);
});
test('director prefers a just-right jolt to one that is too weak or too much', () => {
  const h = new L.HeartModel(), d = new L.FearDirector(L.rng(5)); h.calibrate([70]); let from = 0, until = -1, high = 70; const n = {};
  for (let t = 0; t < 3000; t++) { const e = d.update(t, h, false); if (e) { if (t > 1500) n[e.kind] = (n[e.kind] ?? 0) + 1; from = e.t + 1; until = e.t + 14; high = 70 + ({ figure: 11, silence: 34 }[e.kind] ?? 0); } h.push(t >= from && t < until ? high : 70, t); }
  assert.equal(d.favourite(), 'silence'); assert.equal(Object.entries(n).sort((a, b) => b[1] - a[1])[0][0], 'figure');
});
test('baseline follows slow drift but not a short scare', () => {
  const h = new L.HeartModel(); h.calibrate([70]); for (let i = 0; i < 70; i++) h.push(70, i); for (let i = 0; i < 15; i++) h.push(100, 70 + i); assert.ok(Math.abs(h.baseline - 70) < 1);
  for (let i = 0; i < 600; i++) h.push(80, 90 + i); assert.ok(h.baseline > 78 && h.resting === 70);
});
test('mind learns the tactic that works, survives save and load, ignores junk', () => {
  const m = new Mind(null, L.rng(3)); for (let i = 0; i < 12; i++) { m.mem.escapes = 5; m.learn('stalk', 11); m.learn('ambush', -1); m.learn('cutoff', 0); m.learn('roam', 0); }
  const n = new Mind(JSON.parse(JSON.stringify(m.mem)), L.rng(4)), c = {}; for (let i = 0; i < 400; i++) { const k = n.choose(0); c[k] = (c[k] ?? 0) + 1; }
  assert.equal(Object.entries(c).sort((a, b) => b[1] - a[1])[0][0], 'stalk'); assert.deepEqual(new Mind({ v: 1, runs: 'x', tactics: { bad: 1, stalk: null } }).mem.tactics, {});
});
test('every tactic always yields a walkable target', () => {
  const R = L.rng(9), m = new Mind(null, R); for (let s = 0; s < 60; s++) { const l = L.makeLevel(s); m.begin(); for (let i = 0; i < 8; i++) { const me = l.cells[(R() * l.cells.length) | 0], beast = l.cells[(R() * l.cells.length) | 0]; m.observe(me, R(), i, 1, false);
    for (const k of Object.keys(TACTICS)) for (const goals of [l.fuses, []]) { const c = m.target(l, k, { me, beast, fear: R(), goals, t: 0 }); assert.equal(l.grid[c.z][c.x], 0); } } }
});
test('mercy after long panic, pressure after long calm', () => {
  const m = new Mind(null), c = { x: 1, z: 1 }; for (let t = 0; t < 52; t++) m.observe(c, 0.9, t, 1, false); assert.equal(m.mood(53), 'relief'); for (let t = 100; t < 160; t++) m.observe(c, 0.1, t, 1, false); assert.equal(m.mood(160), 'press');
});
test('it gets craftier when you win and gentler when you lose', () => {
  const share = (mem) => { const m = new Mind({ v: 1, runs: 5, ...mem }, L.rng(2)); let n = 0; for (let i = 0; i < 500; i++) n += m.choose(0) !== 'roam'; return n / 500; };
  assert.ok(share({ escapes: 5 }) > share({}) && share({}) > share({ deaths: 5 }));
});
test('map only reveals what is in view; hints always lead to somewhere new', () => {
  for (let s = 0; s < 40; s++) { const l = L.makeLevel(s), seen = new Set(); let c = l.start, n = 0; L.reveal(l, c, seen); assert.ok(seen.size < 14); assert.ok([...seen].every((k) => { const [x, z] = k.split(',').map(Number); return l.grid[z][x] === 0; }));
    for (let w; (w = L.wayToUnexplored(l, c, seen)); ) { assert.equal(Math.abs(w.x - c.x) + Math.abs(w.z - c.z), 1); c = w; L.reveal(l, c, seen); assert.ok(n++ < 2000); } assert.equal(seen.size, l.cells.length); }
});
const KINDS = ['arrive', 'fuse', 'scare', 'calm', 'hiding', 'caught', 'lost', 'last', 'echo', 'lured', 'door'];
test('built-in writer: every scene and situation gives a short, complete, unrepeated line', () => {
  const R = L.rng(8); for (let i = 0; i < 400; i++) { const w = new Writer(R), runs = (R() * 5) | 0, c = { bpm: 60 + ((R() * 80) | 0), rest: 70, fuses: (R() * 4) | 0, hides: (R() * 5) | 0, runs, escapes: (R() * (runs + 1)) | 0, deaths: (R() * (runs + 1)) | 0, scare: [null, ...Object.keys(L.SCARES)][(R() * 6) | 0] };
    for (const k of KINDS) { const said = Array.from({ length: 5 }, () => w.line(k, c)); assert.equal(new Set(said).size, 5, k); for (const x of said) { assert.ok(x.split(' ').length <= 16, x); assert.doesNotMatch(x, /undefined|NaN|null|\[|=>/); } } }
});
test('built-in writer never claims something untrue', () => {
  const w = new Writer(L.rng(1)), c = { bpm: 72, rest: 70, fuses: 0, hides: 0, runs: 0, escapes: 0, deaths: 0, scare: null }, all = KINDS.flatMap((k) => Array.from({ length: 30 }, () => w.line(k, c))).join('\n');
  assert.doesNotMatch(all, /came back|left me once|last time|A locker\. Again|always end up|Keep your little/);
});
test('autopsy is accurate for every ending', () => {
  const w = new Writer(L.rng(2)); for (const how of ['escaped', 'dead', 'quit']) for (const seconds of [1, 59, 60, 61, 600]) for (const peak of [70, 85, 120]) for (const scare of [null, 'Darkness']) for (const chases of [0, 1, 4]) { const x = w.autopsy({ how, rest: 70, peak, seconds, fuses: 1, chases, hides: 0, scare }); assert.doesNotMatch(x, /undefined|NaN|null|\b1 (minutes|seconds|times)/); assert.ok(x.includes(String(peak - 70))); assert.ok(x.includes(seconds < 60 ? `${seconds} second` : `${(seconds / 60) | 0} minute`)); }
});
test('model choice: any local chat model, never cloud, embedding or slow reasoning models', () => {
  const m = (name, size = 3e9, more) => ({ name, size, ...more });
  assert.equal(chooseModel([]), null); assert.equal(chooseModel(undefined), null); assert.equal(chooseModel([m('qwen2.5:3b'), m('gemma3:4b')]), 'gemma3:4b'); assert.equal(chooseModel([m('some-new-model:7b')]), 'some-new-model:7b');
  assert.equal(chooseModel([m('nomic-embed-text'), m('deepseek-r1:8b'), m('big:cloud'), m('gemma3:4b', 3e9, { remote_host: 'x' }), m('llama3.1:70b', 4e10)]), null);
});
test('pacing cycles build, peak and relax, and always lets the player rest', () => {
  const p = new Pacing(L.rng(6)), seen = []; let sounds = 0, omens = 0, relaxed = 0; for (let t = 0, f = 0.2; t < 900; t += 0.1) { f += ((p.phase === 'relax' ? 0.15 : 0.55) - f) * 0.004; const ph = p.update(t, 0.1, f, false); if (seen.at(-1) !== ph) seen.push(ph); if (p.sound(t)) { sounds++; assert.equal(ph, 'build'); } if (p.omen(t)) omens++; if (ph === 'relax') relaxed += 0.1; }
  const s = seen.join(' '); assert.ok(s.includes('build peak relax build'), s); assert.ok(sounds > 20 && omens > 5); assert.ok(relaxed > 90 && relaxed < 450);
  const q = new Pacing(L.rng(1)); assert.equal(q.update(1, 0.1, 0, true), 'peak'); for (let t = 1; t < 9; t += 0.1) assert.equal(q.update(t, 0.1, 1, true), 'peak'); for (let t = 9; t < 21; t += 0.1) q.update(t, 0.1, 1, false); assert.equal(q.phase, 'relax');
});
test('a heart that dips counts as a reaction', () => {
  const h = new L.HeartModel(), d = new L.FearDirector(L.rng(5)); h.calibrate([80]); let e; for (let t = 0; t < 70; t++) { const x = d.update(t, h, t > 60 || !!e && t < e.t + 16 && false); e ??= x; h.push(e && t > e.t + 2 ? 66 : 80, t); } assert.ok(d.stats[e.kind].sum > 7); assert.ok(e.rise <= 0);
});
test('twists: none on the first run, never the same twice running', () => { assert.equal(chooseTwist(0, null), null); let last = null; for (let i = 0; i < 60; i++) { const t = chooseTwist(3, last); assert.ok(TWISTS[t] && t !== last); last = t; } });
test('reads beat-to-beat times, with and without the energy field', () => {
  assert.deepEqual(L.parseHeartRate(dv(16, 60, 0, 4, 0, 2)).beats, [1, 0.5]); assert.deepEqual(L.parseHeartRate(dv(24, 60, 9, 9, 0, 4)).beats, [1]); assert.deepEqual(L.parseHeartRate(dv(17, 60, 0, 0, 4)).beats, [1]);
});
test('beat clock matches the measured rate, follows changes at once, and uses exact times', () => {
  const run = (c, s, bpm) => { const at = []; for (let i = 0; i < s * 144; i++) if (c.step(1 / 144, bpm)) at.push(i / 144); return at; };
  for (const bpm of [50, 79, 120, 171]) assert.ok(Math.abs(run(new L.BeatClock(), 60, bpm).length - bpm) <= 1);
  const c = new L.BeatClock(); run(c, 10, 60); const f = run(c, 5, 120); assert.ok(Math.abs(f[4] - f[3] - 0.5) < 0.02);
  const e = new L.BeatClock(); e.add([0.9, 1.1, 0.8], 60); const a = run(e, 6, 60); assert.ok([0.9, 1.1, 0.8, 1].every((g, i) => Math.abs(a[i + 1] - a[i] - g) < 0.02), String(a));
  const j = new L.BeatClock(); j.add([5, 0.01, 0.4, 1], 60); assert.deepEqual(j.queue, [1]); j.add([1, 1, 1, 1, 1], 60); assert.equal(j.queue.length, 3);
});
test('heart sound: lub is deeper and longer than dub, clean start and end, full level', async () => {
  const { renderThump, lubDubGap } = await import('./src/heartsound.js'), R = 48000, zero = (a) => { let n = 0; for (let i = 1; i < 4800; i++) n += (a[i] >= 0) !== (a[i - 1] >= 0); return n; }, half = (a) => { const e = a.reduce((x, y) => x + y * y, 0); let s = 0; for (let i = 0; i < a.length; i++) if ((s += a[i] * a[i]) > e * 0.9) return i / R; };
  const avg = (k, f) => { let s = 0; for (let i = 0; i < 12; i++) s += f(renderThump(k, R, L.rng(i))); return s / 12; }; assert.ok(avg('lub', half) > avg('dub', half)); assert.ok(avg('lub', zero) < avg('dub', zero));
  for (const k of ['lub', 'dub']) { const a = renderThump(k, R, L.rng(3)); assert.ok(a.every((x) => Math.abs(x) <= 0.951)); assert.ok(Math.abs(a[0]) < 0.05 && Math.abs(a.at(-1)) < 0.001); }
  for (let b = 40; b <= 200; b += 10) assert.ok(lubDubGap(b) < (60 / b) * 0.6); assert.ok(lubDubGap(60) > lubDubGap(140));
});

import { FLOORS, LAST, gateWants, joinParts } from './src/floors.js';
import { TWISTS as ALL_TWISTS, chooseTwist as pickTwist } from './src/pacing.js';
test('every floor is playable: all reachable without living walls, which are real shortcuts', () => {
  for (const F of FLOORS) { let gates = 0; for (let seed = 0; seed < 60; seed++) {
    const l = L.makeLevel(seed, F.size, F), d = L.distances(l, l.start); assert.ok(l.cells.every((c) => Number.isFinite(d[c.z][c.x]))); assert.equal(new Set(l.fuses.map(L.key)).size, 3); assert.ok(l.lockers.length >= 6, F.key + ' lockers ' + l.lockers.length); gates += l.gates.length;
    for (const q of l.gates) { assert.equal(l.grid[q.z][q.x], 1); const a = { x: q.x - q.dx, z: q.z - q.dz }, b = { x: q.x + q.dx, z: q.z + q.dz }; assert.equal(l.grid[a.z][a.x] + l.grid[b.z][b.x], 0); assert.ok(L.distances(l, a)[b.z][b.x] >= 6); assert.ok(!l.lockers.some((k) => k.x + k.dx === q.x && k.z + k.dz === q.z)); }
  } if (F.gates) assert.ok(gates / 60 >= 4, 'gates ' + gates / 60); else assert.equal(gates, 0); }
});
test('living walls open for calm, close on fear, never on someone inside', () => {
  const w = (o) => gateWants({ open: false, near: true, far: false, fear: 0, occupied: false, ...o }); assert.ok(w({})); assert.ok(!w({ fear: 0.4 })); assert.ok(!w({ near: false })); assert.ok(w({ open: true, fear: 0.4 })); assert.ok(!w({ open: true, fear: 0.6 })); assert.ok(!w({ open: true, far: true })); assert.ok(w({ open: true, fear: 1, occupied: true }));
});
test('a climb joins into one record, water is louder, clashing twists are skipped', () => {
  const p = (t) => ({ samples: [{ t: 1, bpm: 70 }], events: [{ t: 2, label: 'x' }], t, chases: 1, fuses: 3 }), a = joinParts([p(100), p(50)]); assert.deepEqual(a.samples.map((s) => s.t), [1, 101]); assert.deepEqual(a.events.map((e) => e.t), [2, 102]); assert.deepEqual([a.t, a.chases, a.fuses], [150, 2, 6]);
  const wet = FLOORS[1].wet, r = (move, wet) => L.hearingRadius({ fear: 0, move, hidden: false, wet }); assert.ok(r('walk', wet) > r('walk')); assert.equal(r('crouch', wet), r('crouch'));
  const R = L.rng(4); for (let i = 0; i < 200; i++) for (const F of FLOORS) { const k = pickTwist(1, null, R, F.skip); assert.ok(ALL_TWISTS[k] && !F.skip.includes(k)); }
});
test('unlocked floors survive a reload and bad data', () => {
  assert.equal(new Mind({ v: 1, floor: 2 }).mem.floor, 2); assert.equal(new Mind({ v: 1, floor: 99 }).mem.floor, LAST); assert.equal(new Mind({ v: 1, floor: 'x' }).mem.floor, 0); assert.equal(new Mind({ v: 1, escapes: 3 }).mem.floor, 1); assert.equal(new Mind(null).mem.floor, 0);
  const m = new Mind(null); m.hid(); m.settled(5); m.climb(2); assert.equal(m.hidesNow, 1); assert.deepEqual(m.calmNow, [5]); assert.equal(m.heat.size, 0); assert.ok(m.cunning > new Mind(null).cunning);
});

import { Progress, MODES, MEDALS, starsFor } from './src/progress.js';
test('difficulties get harder in every way that matters', () => { const m = Object.values(MODES); for (let i = 1; i < 3; i++) { assert.ok(m[i].lives < m[i - 1].lives); for (const k of ['ear', 'speed', 'stride']) assert.ok(m[i][k] > m[i - 1][k], k); } });
test('stars, medals and best results are kept, never lost', () => {
  const p = new Progress(null); assert.equal(p.mode, 'normal'); assert.equal(starsFor({ caught: 0, fear: 0.1 }).total, 3); assert.equal(starsFor({ caught: 2, fear: 0.9 }).total, 1);
  let r = p.clear(0, { caught: 0, fear: 0.1, chases: 0 }); assert.deepEqual(r.won, ['ward', 'ghost', 'perfect']); r = p.clear(0, { caught: 1, fear: 0.9, chases: 2 }); assert.equal(r.total, 1); assert.equal(p.stars.normal[0], 3); assert.deepEqual(r.won, []);
  for (const f of [1, 2]) p.clear(f, { caught: 1, fear: 0.9, chases: 1 }); r = p.clear(3, { caught: 1, fear: 0.9, chases: 1, whole: true }); assert.deepEqual(r.won, ['engine', 'climb', 'easy', 'normal']); assert.ok(!p.medals.includes('nightmare'));
  const q = new Progress(JSON.parse(JSON.stringify(p.save()))); assert.deepEqual(q.save(), p.save());
  const e = new Progress({ v: 1, mode: 'easy' }); for (let f = 0; f < 4; f++) e.clear(f, { caught: 1, fear: 0.9, chases: 1 }); assert.ok(e.medals.includes('easy') && !e.medals.includes('normal'));
  for (const bad of [{ v: 1, mode: 'constructor', medals: ['x', 'toString', 'spark', 'spark'], stars: { easy: [9, -1, 'a'] }, fails: 'x' }, 5, {}]) { const b = new Progress(bad); assert.equal(b.mode, 'normal'); assert.ok(b.medals.length <= 1); assert.ok(Object.values(b.stars).flat().every((n) => n >= 0 && n <= 3)); }
});
test('losing always says something true and repeated defeats bring help', () => {
  const p = new Progress(null); assert.equal(p.help(1), 0); assert.match(p.lose(1, 1), /1 of 3 fuses\. Your best yet/); assert.match(p.lose(1, 0), /best in The Flood is 1/); assert.equal(p.help(1), 1); assert.match(p.lose(1, 3), /all three/); for (let i = 0; i < 9; i++) p.lose(1, 0); assert.equal(p.help(1), 2); p.clear(1, { caught: 1, fear: 1, chases: 1 }); assert.equal(p.help(1), 0);
  assert.match(p.goal(0), /Next medal/); for (const id of Object.keys(MEDALS)) p.award(id); assert.match(p.goal(0), /every medal/);
});


import { readFileSync, readdirSync } from 'node:fs';
import { Smooth } from './src/smooth.js';
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
/** Play on a pretend computer. gpu and cpu: milliseconds of work for a frame at full sharpness, hz: the screen, free: frames do not wait for the screen. */
const play = (s, seconds, { gpu = 3, cpu = 2, hz = 60, free = false, hiccup = 0 }) => { const beat = 1000 / hz; let t = 0, n = 0, changes = 0, sharp = 0; for (; t < seconds * 1000; n++) { const busy = Math.max(cpu, 1 + (gpu - 1) * s.scale ** 2) + (hiccup && n % hiccup === 0 ? 90 : 0), ms = free ? Math.max(beat, busy) : Math.ceil(busy / beat - 1e-9) * beat; t += ms; if (s.scale === s.most) sharp += ms; if (s.frame(ms)) changes++; } return { ms: t / n, changes, sharp: sharp / t }; };
test('a slow graphics chip gets fewer pixels until the game runs smoothly, without flickering between sizes', () => {
  for (const hz of [60, 75, 120, 144]) for (const free of [false, true]) for (const gpu of [22, 30, 45]) { const s = new Smooth(1), m = { gpu, hz, free }, id = JSON.stringify(m); play(s, 8, m); const r = play(s, 120, m); assert.ok(r.ms < 21, `${id} ${r.ms.toFixed(1)} ms`); assert.ok(r.changes <= 12, `${id} ${r.changes} changes`); assert.ok(s.scale >= 0.5 && s.scale < 1); }
});
test('a fast computer, a stutter or a power saver never costs sharpness', () => {
  for (const m of [{ hz: 60 }, { hz: 144 }, { hz: 60, gpu: 15 }, { hz: 60, hiccup: 45 }]) assert.deepEqual([play(new Smooth(1), 120, m).changes, m], [0, m]);
  const s = new Smooth(1); for (let i = 0; i < 80; i++) s.idle(1000 / 30); assert.equal(play(s, 120, { hz: 30 }).changes, 0);
  const b = new Smooth(1); for (let i = 0; i < 80; i++) b.idle(i % 3 ? 50 : 1000 / 60); play(b, 20, { gpu: 40 }); assert.ok(b.scale < 0.9, 'slow while loading is not a slow screen');
});
test('fewer pixels are given back when they do not help, or are no longer needed', () => {
  const s = new Smooth(1), slow = { cpu: 30, gpu: 5 }; play(s, 20, slow); assert.ok(play(s, 600, slow).sharp > 0.9);
  const q = new Smooth(1); play(q, 20, { gpu: 40 }); assert.ok(q.scale < 0.9); play(q, 90, { gpu: 5 }); assert.equal(q.scale, 1);
  const w = new Smooth(1, 0.7); assert.equal(w.scale, 0.7); w.limit(1.5); assert.equal(w.scale, 0.7); w.limit(0.6); assert.equal(w.scale, 0.6); const v = new Smooth(1); v.limit(1.5); assert.equal(v.scale, 1.5); for (const bad of [0, NaN, -3, 99]) { const x = new Smooth(1, bad).scale; assert.ok(x >= 0.5 && x <= 1); }
});
/** Every file main.js leads to. At first: only the ones the words and buttons wait for. */
const files = (first) => { const used = new Set(), visit = (f) => { if (used.has(f)) return; used.add(f); for (const [, to] of read(f).matchAll(first ? /from '(\.[^']+)'/g : /(?:from |import\()'(\.[^']+)'/g)) visit(new URL(to, 'http://x/' + f).pathname.slice(1)); }; visit('src/main.js'); return [...used].sort(); };
test('the page asks for exactly the files the game is made of, and nobody waits for 3D to press a button', () => {
  const listed = [...read('index.html').matchAll(/rel="modulepreload" href="([^"]+)"( fetchpriority="low")?/g)], names = (list) => list.map((m) => m[1]).sort();
  assert.deepEqual(names(listed), files(false)); assert.deepEqual(names(listed.filter((m) => !m[2])), files(true)); assert.ok(!files(true).some((f) => /three|world|creatures/.test(f)), String(files(true)));
});
test('the slimmed three.js has every part the game names (if not: npm run vendor)', async () => {
  const three = await import('./vendor/three/three.slim.js'); for (const f of readdirSync(new URL('src', import.meta.url))) for (const [, name] of read('src/' + f).matchAll(/THREE\.(\w+)/g)) assert.ok(name in three, `${name} in ${f}`);
});
test('joining shapes keeps every corner and every direction where it was', async () => {
  const THREE = await import('./vendor/three/three.slim.js'), { bake } = await import('./src/creatures.js'), skin = new THREE.MeshStandardMaterial(), [root, arm, hand] = [1, 2, 3].map(() => new THREE.Group());
  root.position.x = 5; root.add(arm); arm.position.y = 1; arm.rotation.set(0.5, 0.2, 0); arm.add(hand); hand.rotation.z = 1; hand.scale.set(1, 2, 0.5);
  for (const [part, shape, x] of [[root, new THREE.BoxGeometry(1, 2, 3), 1], [root, new THREE.CylinderGeometry(1, 2, 1, 5), -1], [arm, new THREE.BoxGeometry(1, 1, 1), 2], [hand, new THREE.CylinderGeometry(1, 1, 2, 4), 0]]) { const m = new THREE.Mesh(shape, skin); m.position.x = x; m.rotation.y = x; part.add(m); }
  const corners = () => { const out = []; root.updateMatrixWorld(true); root.traverse((o) => { if (o.isMesh) for (const i of o.geometry.index.array) out.push([...new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld), ...new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.normal, i).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(o.matrixWorld))]); }); return out; };
  const was = corners(); bake(root, [arm]); const now = corners(); let meshes = 0; root.traverse((o) => (meshes += !!o.isMesh)); assert.equal(meshes, 2); assert.equal(now.length, was.length); assert.ok(was.every((a) => now.some((b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-4))));
});
test('the second Listener borrows every shape and skin from the first, and moves by itself', async () => {
  const brush = new Proxy({}, { get: () => () => brush, set: () => true }); globalThis.document ??= { createElement: () => ({ getContext: () => brush }) }; // makes the skin without a browser
  const { makeBeast } = await import('./src/creatures.js'), a = makeBeast(), b = a.twin(), parts = (m) => { const all = []; m.group.traverse((o) => all.push(o)); return all; }, [x, y] = [parts(a), parts(b)], pose = (all) => JSON.stringify(all.map((o) => [...o.position, ...o.rotation, ...o.scale]));
  assert.ok(x.length > 40 && x.length === y.length); x.forEach((o, i) => { assert.notEqual(o, y[i]); assert.equal(o.geometry, y[i].geometry); assert.equal(o.material, y[i].material); }); assert.ok(y.includes(b.head) && b.group === y[0]);
  const still = pose(y); a.animate(0.1, 3, 1); assert.equal(pose(y), still); const first = pose(x); b.animate(0.1, 3, 1); assert.notEqual(pose(y), still); assert.equal(pose(x), first);
});
