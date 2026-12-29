import test from 'node:test';
import assert from 'node:assert/strict';
import { Mind, TACTICS } from './src/mind.js';
import * as L from './src/logic.js';
const dv = (...b) => new DataView(Uint8Array.from(b).buffer);
test('parses 8-bit, 16-bit and no-contact heart rate packets', () => {
  assert.deepEqual(L.parseHeartRate(dv(0, 72)), { bpm: 72, contact: true });
  assert.deepEqual(L.parseHeartRate(dv(1, 0x2c, 1)), { bpm: 300, contact: true });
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
test('director learns the scare that works', () => {
  const h = new L.HeartModel(), d = new L.FearDirector(L.rng(5)); h.calibrate([70]); let until = -1; const n = {};
  for (let t = 0; t < 3000; t++) { const e = d.update(t, h, false); if (e) { if (t > 1500) n[e.kind] = (n[e.kind] ?? 0) + 1; if (e.kind === 'figure') until = t + 10; } h.push(t < until ? 95 : 70, t); }
  assert.equal(d.favourite(), 'figure'); assert.equal(Object.entries(n).sort((a, b) => b[1] - a[1])[0][0], 'figure');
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
