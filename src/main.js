import { BeatClock, HeartModel, SimulatedHeart, FearDirector, makeLevel, distances, nextStep, hearingRadius, DIRS, SCARES, key, reveal, wayToUnexplored } from './logic.js';
import { Mind } from './mind.js';
import { HeartBand } from './heart.js';
import { Smooth } from './smooth.js';
import { Sound } from './audio.js';
import { Pacing, TWISTS, chooseTwist } from './pacing.js';
import { Progress, MODES, MEDALS, starText } from './progress.js';
import { FLOORS, LAST, gateWants, joinParts } from './floors.js';
/** The rest of the program, and what is made with it. Empty until boot() and prepare() fill it in. */
let THREE, World, C, H, at, Picture, Sense, Voice, drawMap, drawReport, clock, world, cam, picture, sense, voice;

const $ = (id) => document.getElementById(id), breathe = (ms) => new Promise((ok) => setTimeout(ok, ms)), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), rand = (a, b) => a + Math.random() * (b - a);
const band = new HeartBand(), snd = new Sound();
const recall = () => { try { return JSON.parse(localStorage.getItem('pulse.mind')); } catch { return null; } };
let mind = new Mind(recall()); const remember = () => { try { localStorage.setItem('pulse.mind', JSON.stringify(mind.mem)); } catch { /* memory lasts until the page closes */ } };
const knows = () => { $('memory').hidden = !mind.mem.runs; $('memoryText').textContent = `It remembers you from ${mind.mem.runs} earlier run${mind.mem.runs === 1 ? '' : 's'}.`; };
let prog = new Progress((() => { try { return JSON.parse(localStorage.getItem('pulse.progress')); } catch { return null; } })()); const keep = () => { try { localStorage.setItem('pulse.progress', JSON.stringify(prog.save())); } catch { /* this visit only */ } };
let lastTwist = null, floor = 0, picked = 0, climb = null;
const lies = $('lies'); try { lies.checked = localStorage.getItem('pulse.lies') === '1'; } catch { /* default: off */ } lies.onchange = () => { try { localStorage.setItem('pulse.lies', lies.checked ? '1' : '0'); } catch { /* this visit only */ } };
const volumes = document.querySelectorAll('.heartvol'), setVolume = (v) => { snd.heartVolume = v / 100; for (const x of volumes) x.value = v; };
try { setVolume(Math.min(200, Math.max(0, Number(localStorage.getItem('pulse.volume') ?? 100)))); } catch { setVolume(100); }
for (const x of volumes) { x.oninput = () => { setVolume(Number(x.value)); try { localStorage.setItem('pulse.volume', x.value); } catch { /* this visit only */ } }; x.onchange = () => { audioOn(); snd.heartbeat(0.25, 72); }; }
const beatClock = new BeatClock(); band.addEventListener('beat', (e) => beatClock.add(e.detail.beats, e.detail.bpm));
// Write to the page only when something changed. Every write makes the browser lay it out again.
const say = (id, text) => { const e = $(id); if (e.textContent !== text) e.textContent = text; }, style = (e, name, value) => { if (e.style.getPropertyValue(name) !== value) e.style.setProperty(name, value); }, hide = (id, on) => { const e = $(id); if (e.hidden !== on) e.hidden = on; };
/** What the band says right now, not a smoothed value. */
const measured = () => (useBand && band.live ? band.bpm : g ? g.heart.bpm : 70);
const keys = new Set(); let state = 'title', g = null, useBand = false, resting = null, padBefore = [], calib = null, breakOffered = false;

// ---------- picture ----------
const sharpest = () => Math.min(devicePixelRatio, 1.5), smooth = new Smooth(sharpest(), (() => { try { return Number(localStorage.getItem('pulse.scale')); } catch { return 0; } })()); let ready = false, still = 0;
function resize() { smooth.limit(sharpest()); if (!picture) return; picture.size(innerWidth, innerHeight, smooth.scale); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); still = 0; }
addEventListener('resize', resize); resize();

// ---------- input ----------
addEventListener('keydown', (e) => { if (state === 'play' && ['Space', 'Tab', 'ControlLeft'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (state === 'play') { if (e.code === 'KeyE') g.use = true; if (e.code === 'KeyF') toggleTorch(); if (e.code === 'KeyM') toggleMap(); if (e.code === 'KeyQ') dropDecoy(); if (e.code === 'Escape') pause(); } });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
addEventListener('mousemove', (e) => { if (state === 'play' && document.pointerLockElement) look(e.movementX * 0.0021, e.movementY * 0.0021); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && !g.pad) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });
$('view').addEventListener('click', () => state === 'play' && lock()); document.addEventListener('pointerlockerror', () => state === 'play' && !g.pad && hint('Click to look around.', 5));
const lock = () => { try { $('view').requestPointerLock()?.catch?.(() => {}); } catch { /* controller play works without it */ } };
const look = (x, y) => { g.yaw -= x; g.pitch = clamp(g.pitch - y, -1.35, 1.35); };
const toggleTorch = () => { g.torch = !g.torch; snd.hiss(2600, 0.03, 0.25); };
let mapOn = true; const toggleMap = () => { mapOn = !mapOn; $('map').hidden = !mapOn; };
const getPad = () => [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.mapping === 'standard');
const rumble = (strong, weak, ms) => { if (g?.pad) getPad()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(strong), weakMagnitude: clamp(weak) }).catch(() => {}); };
function readPad() {
  const p = getPad(), out = { x: 0, z: 0, lx: 0, ly: 0, sprint: false, hit: () => false }; if (!p) return out;
  const dz = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86), down = p.buttons.map((b) => b.pressed), before = padBefore; padBefore = down;
  Object.assign(out, { x: dz(p.axes[0]), z: dz(p.axes[1]), lx: dz(p.axes[2]), ly: dz(p.axes[3]), sprint: p.buttons[6]?.value > 0.3 || down[10], focus: down[4], hit: (i) => down[i] && !before[i] });
  if (g && (out.x || out.z || out.lx || out.ly || down.some(Boolean))) g.pad = true; return out;
}

// ---------- screens ----------
const show = (id) => { for (const s of ['title', 'calib', 'pause', 'report']) $(s).hidden = s !== id; $('hud').hidden = !(state === 'play' || state === 'pause'); $(id)?.querySelector('.primary')?.focus({ preventScroll: true }); };
const audioOn = () => { try { if (!snd.c) { snd.start(); snd.prepare(breathe).catch(() => {}); } snd.c.resume(); snd.ramp(snd.master, 0.8, 0.1); } catch (e) { console.warn('Playing without sound:', e); } };
async function connect(all) {
  audioOn(); $('status').textContent = 'Choose your band in the Chrome window…';
  try {
    if (!HeartBand.supported) throw new Error('Bluetooth is not available in this browser. Use Chrome or Edge on a computer with Bluetooth.');
    await band.connect(all); $('status').textContent = 'Connected. Waiting for a heartbeat…';
    await new Promise((ok, no) => { if (band.live) return ok(); band.addEventListener('beat', ok, { once: true }); setTimeout(() => no(new Error('Connected, but no heart rate arrived. Check that the band is on your wrist and broadcasting.')), 20000); });
    useBand = true; beginCalibration();
  } catch (e) { $('all').hidden = false; $('status').textContent = e.name === 'NotFoundError' ? (/cancel/i.test(e.message) ? 'No device chosen. If the band was missing, check that heart rate broadcast is on.' : 'Chrome could not find a heart rate device or service. Check that broadcast is on.') : e.message; }
}
$('connect').onclick = () => connect(false); $('all').onclick = () => connect(true);
$('sim').onclick = () => { audioOn(); useBand = false; beginCalibration(); };
$('retry').onclick = () => { state = 'title'; show('title'); connect(true); };
$('fallback').onclick = () => { useBand = false; beginCalibration(); };
$('forget').onclick = () => { const { floor: reached, cleared } = mind.mem; mind = new Mind(null); Object.assign(mind.mem, { floor: reached, cleared }); remember(); knows(); choose(0); };
/** Any floor already reached can be the start of the next climb. */
function choose(i) {
  picked = Math.min(i, mind.mem.floor); if (state === 'report') prepare(picked); for (const box of document.querySelectorAll('.floors')) { box.hidden = !mind.mem.floor; box.lastElementChild.replaceChildren(...FLOORS.slice(0, mind.mem.floor + 1).map((f, k) => { const b = document.createElement('button'); b.type = 'button'; const n = prog.shown(k); b.textContent = n ? `${f.name}  ${starText(n)}` : f.name; if (n) b.setAttribute('aria-label', `${f.name}, ${n} of 3 stars`); b.setAttribute('aria-pressed', k === picked); b.onclick = () => { choose(k); [...box.lastElementChild.children][k].focus(); }; return b; })); }
  $('again').textContent = picked === LAST || picked ? `Go back to ${FLOORS[picked].name}` : 'Go back in';
}
function chooseMode(m) {
  prog.mode = m; keep(); for (const box of document.querySelectorAll('.modes')) { box.querySelector('.row').replaceChildren(...Object.entries(MODES).map(([id, d], k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.name; b.setAttribute('aria-pressed', id === m); b.onclick = () => { chooseMode(id); box.querySelectorAll('button')[k].focus(); }; return b; })); box.querySelector('p').textContent = MODES[m].text; }
}
function drawMedals(fresh = []) {
  $('medalCount').textContent = `Medals ${prog.medals.length} of ${Object.keys(MEDALS).length}`; $('medalsWon').textContent = `Medals ${prog.medals.length} of ${Object.keys(MEDALS).length}`;
  for (const list of document.querySelectorAll('.medals')) list.replaceChildren(...Object.entries(MEDALS).map(([id, [name, how]]) => { const li = document.createElement('li'), b = document.createElement('b'), has = prog.medals.includes(id); li.className = fresh.includes(id) ? 'new' : has ? 'won' : ''; b.textContent = (has ? '● ' : '○ ') + name + (fresh.includes(id) ? ', new' : ''); li.append(b, how); return li; }));
}
let toastTimer; function medal(id, quiet) { const name = prog.award(id); if (!name) return; keep(); climb.won.push(id); if (quiet) return; toast(name); }
function toast(name) { $('toast').textContent = `Medal earned: ${name}`; $('toast').style.opacity = 1; snd.medal(); clearTimeout(toastTimer); toastTimer = setTimeout(() => ($('toast').style.opacity = 0), 4500); }
chooseMode(prog.mode); drawMedals(); knows(); choose(mind.mem.cleared ? 0 : mind.mem.floor);
$('resume').onclick = () => { state = 'play'; show(); audioOn(); last = performance.now(); smooth.rest(); lock(); };
$('quit').onclick = () => finish('quit');
$('again').onclick = () => { audioOn(); if (useBand && !band.live) { state = 'title'; show('title'); $('status').textContent = 'The band stopped sending. Connect it again.'; return; } const i = picked, go = () => state === 'report' && start(undefined, undefined, i); if (prepared.has(i)) go(); else prepare(i).then(go); };
function pause(title = 'Paused', text = 'It is still listening.') { state = 'pause'; $('pauseTitle').textContent = title; $('pauseText').textContent = text; show('pause'); document.exitPointerLock?.(); voice.hush(); snd.ramp(snd.master, 0, 0.1); }
function beginCalibration() { state = 'calib'; show('calib'); calib = { t: 0, need: useBand ? 25 : 4, values: [], tick: 0, silent: 0 }; $('calibHelp').hidden = true; $('bar').firstElementChild.style.width = 0; $('big').textContent = '--'; prepare(picked).then(() => voice?.warm(), fail); }
function stepCalibration(dt) {
  const ok = !useBand || band.live, there = prepared.has(picked); if (ok) calib.t += dt; calib.tick += dt;
  if (calib.tick > 1) { calib.tick = 0; const v = useBand ? band.bpm : 70 + rand(-1, 1); if (ok) { calib.values.push(v); $('big').textContent = Math.round(v); } }
  say('calibNote', !there && calib.t >= calib.need ? 'Almost there. The building is still being made ready.' : ok ? (useBand ? 'Breathe normally. The sound you hear is your own heart.' : 'Using a simulated pulse.') : 'The band went quiet. Restarting its signal. Keep HR broadcast on and the workout running.');
  if (ok && beatClock.step(dt, useBand ? band.bpm : 70)) { snd.heartbeat(0.25, useBand ? band.bpm : 70); $('big').style.setProperty('--beat', 1.06); setTimeout(() => $('big').style.setProperty('--beat', 1), 110); }
  calib.silent = ok ? 0 : calib.silent + dt; hide('calibHelp', calib.silent < 12); say('calibInfo', useBand ? band.details : '');
  $('bar').firstElementChild.style.width = `${clamp(calib.t / calib.need) * 100}%`;
  if (there && calib.t >= calib.need && calib.values.length) { resting = calib.values; try { start(undefined, undefined, picked); } catch (e) { state = 'title'; show('title'); $('status').textContent = `The game could not start: ${e.message}`; console.error(e); } }
}

// ---------- run ----------
function start(seed = (Math.random() * 1e9) | 0, twist, to = 0, on = false) {
  floor = to; const F = FLOORS[floor], level = makeLevel(seed, F.size, F), heart = new HeartModel(), was = on ? g : null; heart.calibrate(resting ?? [70]);
  if (was) { Object.assign(heart, { baseline: was.heart.baseline, range: was.heart.range, recent: was.heart.recent, smooth: was.heart.smooth }); mind.climb(floor); } else { climb = { parts: [], from: floor, won: [] }; mind.begin(); mind.depth = floor; }
  world.build(level, F.key); smooth.rest(12);
  g = { t: 0, level, heart, sim: new SimulatedHeart(heart.baseline), director: new FearDirector(Math.random, was ? was.director.stats : mind.mem.scares), events: [], pos: at(level.start, 1.62), yaw: Math.PI, pitch: 0, eye: 1.62, torch: true, fuses: 0, lives: prog.rules.lives, rules: prog.rules, caughtN: 0, fearSum: 0, hidden: null, stamina: 1, tired: false, bob: 0, move: 'still',
    beast: { pos: at(level.creature), mode: 'dormant', wake: 26, target: null, step: 0, click: 4, notice: 0, chaseT: 0, quiet: 0, speed: 0, rage: 0, pull: 0, scan: 0 },
    pacing: new Pacing(), twist: null, heardPhase: 0, lie: 0, focus: false, frightAt: null, usedLockers: new Set(), phase: 0, beat: 0, hurt: 0, black: 0, lamp: 1, flicker: 0, quietBed: 0, later: [], sampleT: 0, lineT: -30, calmFrom: null, figureT: 0, grace: 0, over: false, peakT: 0, seen: new Set(), visited: new Map(), mapT: 0, lift: 0, glow: 0, floor, decoys: Math.min(4, prog.rules.decoys + (was?.decoys ?? 0) + prog.help(to)), decoy: null, jarCells: [], echo: { pos: at(level.start), awake: false, move: 0, from: null, to: null, away: 0, seen: false }, circles: 0, circleHint: 0, pad: false, lost: false, hot: 0, doors: 0 };
  const spots = level.cells.filter((c) => c.x + c.z > 5 && !level.fuses.some((f) => f.x === c.x && f.z === c.z) && !level.lockers.some((l) => l.x === c.x && l.z === c.z));
  for (let i = 0; i < 3; i++) { const c = spots.splice((Math.random() * spots.length) | 0, 1)[0]; g.jarCells.push({ ...c, taken: false }); world.jars[i].group.position.copy(at(c, F.wet ? 0.17 : 0)); world.jars[i].group.visible = true; }
  sense.reset(); g.twist = lastTwist = twist ?? (floor < mind.mem.floor || mind.mem.cleared ? chooseTwist(1, lastTwist, Math.random, F.skip) : null); // a floor's first visit is played straight
  if (was) { g.sim.arousal = was.sim.arousal; g.pad = was.pad; } if (g.twist === 'dark') g.decoys = Math.max(3, g.decoys); if (g.twist === 'frail') { g.lives = 1; g.decoys = Math.max(3, g.decoys); } if (F.echo === 'start' && g.twist !== 'frail') after(15, wakeEcho); if (g.twist === 'rust') g.lift = 0.5; if (g.twist === 'awake') { g.fuses = 1; for (const f of world.fuses.slice(0, 1)) { f.taken = true; f.core.visible = false; f.light.intensity = 0; } after(12, wakeEcho); }
  if (g.twist === 'awake' || (F.echo !== 'none' && g.twist !== 'frail')) world.echo; // it will wake up on this floor. If it is not there yet, make it now, while the screen is black
  state = 'play'; show(); $('black').style.opacity = g.black = 1; after(3.4, () => { if (!g.over) g.black = 0; }); card(F); $('slats').hidden = true; $('line').style.opacity = 0; if (document.activeElement) document.activeElement.blur(); lock(); last = performance.now();
  if (prog.help(floor)) after(19.5, () => hint(`This floor has beaten you ${prog.fails[floor]} times. You carry extra decoy hearts.`, 5));
  after(4.5, () => hint('Find 3 fuses. Bring them back to this elevator.', 6)); if (g.twist) after(11, () => hint(`${TWISTS[g.twist].name}. ${TWISTS[g.twist].text}`, 8)); else if (floor) after(11, () => hint(F.rule, 8)); else { after(11, () => hint('It can hear your heart. Stay calm and it cannot find you.', 7)); after(32, () => hint(`Hold ${g.pad ? 'L1' : 'R'} to focus. Every heartbeat shows what is near.`, 7)); } after(22, () => speak(F.voice));
}
function card(F) { $('card').className = ''; $('cardDepth').textContent = `${F.depth}, ${prog.rules.name}`; $('cardName').textContent = F.name; $('cardRule').textContent = F.rule; $('card').style.opacity = 1; after(3.6, () => ($('card').style.opacity = 0)); }
const part = () => ({ samples: g.heart.samples, events: g.events, t: g.t, chases: g.chases ?? 0, fuses: g.fuses });
/** The elevator goes up one floor, or out. */
function leave() {
  const r = prog.clear(floor, { caught: g.caughtN, fear: g.fearSum / Math.max(1, g.t), chases: g.chases ?? 0, whole: floor === LAST && climb.from === 0 }); climb.won.push(...r.won); climb.last = r; keep();
  if (floor === LAST) return finish('escaped');
  g.over = true; g.by = null; g.black = 1; snd.power(); mark(`Left ${FLOORS[floor].name}`); voice.hush(); $('prompt').textContent = ''; mind.mem.floor = Math.max(mind.mem.floor, floor + 1); remember();
  $('hint').style.opacity = 0; $('card').className = 'cleared'; $('cardDepth').textContent = `${FLOORS[floor].name} cleared`; $('cardName').textContent = starText(r.total); $('cardName').setAttribute('aria-label', `${r.total} of 3 stars`);
  $('cardRule').textContent = [r.untouched ? 'Never caught.' : `Caught ${g.caughtN === 1 ? 'once' : g.caughtN + ' times'}. Get through untouched for another star.`, r.calm ? 'You kept your heart calm.' : 'Keep your heart calmer for another star.', r.won.length ? `Medal${r.won.length > 1 ? 's' : ''}: ${r.won.map((m) => MEDALS[m][0]).join(', ')}.` : ''].join(' '); after(0.5, () => { $('card').style.opacity = 1; snd.medal(); });
  after(2, () => prepare(floor + 1)); const go = () => { if (!prepared.has(floor + 1)) return after(0.1, go); climb.parts.push(part()); start(undefined, undefined, floor + 1, true); }; after(5.5, go);
}
const after = (s, fn) => g.later.push({ t: g.t + s, fn });
const mark = (label, major = true, rise = null) => { const e = { t: g.t, label, major, rise }; g.events.push(e); return e; };
let hintTimer; function hint(text, s = 4) { $('hint').textContent = text; $('hint').style.opacity = 1; clearTimeout(hintTimer); hintTimer = setTimeout(() => ($('hint').style.opacity = 0), s * 1000); }
async function speak(kind, force) {
  const run = g; if (!force && g.t - g.lineT < 24) return; g.lineT = g.t;
  const fav = g.director.favourite(), text = await voice.line(kind, { bpm: Math.round(g.heart.bpm), rest: Math.round(g.heart.baseline), fuses: g.fuses, fear: fav && SCARES[fav], habits: mind.facts(), scare: fav, hides: mind.hidesNow, runs: mind.mem.runs, escapes: mind.mem.escapes, deaths: mind.mem.deaths });
  if (g !== run || state !== 'play' || g.over) return;
  $('line').textContent = text; $('line').style.opacity = 1; voice.say(text); setTimeout(() => ($('line').style.opacity = 0), 6000);
}
const cellOf = (p) => ({ x: Math.round(p.x / C), z: Math.round(p.z / C) });
const open = (x, z) => g.level.grid[z]?.[x] === 0;
function collide(p, r = 0.36) {
  const c = cellOf(p); for (let z = c.z - 1; z <= c.z + 1; z++) for (let x = c.x - 1; x <= c.x + 1; x++) if (!open(x, z)) box(p, x * C, z * C, C / 2, C / 2, r);
  for (const l of world.lockers) box(p, l.pos.x, l.pos.z, l.dx ? 0.3 : 0.43, l.dx ? 0.43 : 0.3, r); for (const f of world.fuses) box(p, f.pos.x, f.pos.z, 0.25, 0.25, r);
}
function box(p, cx, cz, hx, hz, r) { const nx = clamp(p.x, cx - hx, cx + hx), nz = clamp(p.z, cz - hz, cz + hz), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d >= r) return; if (d > 1e-5) { p.x = nx + (dx / d) * r; p.z = nz + (dz / d) * r; } else { const ox = hx + r - Math.abs(p.x - cx), oz = hz + r - Math.abs(p.z - cz); if (ox < oz) p.x += Math.sign(p.x - cx || 1) * ox; else p.z += Math.sign(p.z - cz || 1) * oz; } }
function sees(a, b) { const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.4); for (let i = 1; i < n; i++) { const q = i / n, c = cellOf({ x: a.x + (b.x - a.x) * q, z: a.z + (b.z - a.z) * q }); if (!open(c.x, c.z)) return false; } return true; }
const forward = () => new THREE.Vector3(-Math.sin(g.yaw), 0, -Math.cos(g.yaw));

function stepHeart(dt) {
  const calmNow = g.hidden || g.move === 'still' || g.move === 'crouch', simBpm = g.sim.step(dt, { exertion: g.move === 'sprint' ? 1.2 : g.beast.mode === 'chase' ? 1.4 : 0, calm: calmNow && g.beast.mode !== 'chase' });
  g.sampleT += dt; if (g.sampleT >= 1) {
    g.sampleT = 0; if (!useBand) g.heart.push(simBpm, g.t); else if (band.live) g.heart.push(band.bpm, g.t);
    const lost = useBand && !band.live; if (lost !== g.lost) { g.lost = lost; hint(lost ? 'Band signal lost. Trying to reconnect…' : 'Band reconnected.', 5); }
    g.hot = useBand && band.live && band.bpm > 170 ? g.hot + 1 : 0; if (g.hot > 5 && !breakOffered) { breakOffered = true; pause('Take a break', `Your heart rate is ${band.bpm}. Rest until it settles, and stop if you feel unwell.`); }
  }
  const fear = g.heart.fear; g.fearSum += fear * dt; const beat = beatClock.step(dt, measured()); g.beat = Math.max(0, g.beat - dt * 4.5);
  if (beat) { g.beat = 1; echoStep(); sense.pulse(g.pos, fear); if (g.decoy) snd.decoyBeat(g.decoy.at); if (fear > 0.12 || g.hidden) rumble(0.18 + fear * 0.65, fear * 0.2, 75); setTimeout(() => state === 'play' && fear > 0.12 && rumble(0.1 + fear * 0.4, 0, 55), 210); }
  // The sound is the measured beat. Only if the player opts in does it drift ahead as dread builds.
  const lying = lies.checked && !g.focus && g.fuses > 0 && g.pacing.phase === 'build' && g.pacing.tension > 0.5 && fear < 0.6; g.lie += ((lying ? 0.16 : 0) - g.lie) * Math.min(1, dt * 0.25); g.heardPhase += (measured() / 60) * (1 + g.lie) * dt;
  if (g.lie < 0.01 ? beat : g.heardPhase >= 1) { g.heardPhase = 0; snd.heartbeat(Math.min(1, g.quietBed > 0 || g.focus ? fear + 0.4 : fear + g.lie), measured() * (1 + g.lie)); }
  if (lying && !g.toldLie) { g.toldLie = true; after(14, () => hint('The heartbeat you hear can lie. The number never does.', 6)); }
  if (fear > 0.6) g.frightAt = g.t; else if (g.frightAt !== null && fear < 0.3) { const took = g.t - g.frightAt; mind.settled(took); if (took <= 10) medal('steady'); g.frightAt = null; }
  if (fear > 0.65) g.peakT = g.t; else if (fear < 0.25 && g.t - g.peakT < 90 && g.peakT > 0) { g.peakT = -1; speak('calm'); }
}

function stepPlayer(dt, pad) {
  look(pad.lx * Math.abs(pad.lx) * 2.7 * dt, pad.ly * Math.abs(pad.ly) * 2 * dt); if (pad.hit(0)) g.use = true; if (pad.hit(3)) toggleTorch(); if (pad.hit(12) || pad.hit(17)) toggleMap(); if (pad.hit(2)) dropDecoy(); if (pad.hit(1)) g.padCrouch = !g.padCrouch; if (pad.hit(9)) return pause();
  let x = pad.x + keys.has('KeyD') - keys.has('KeyA'), z = pad.z + keys.has('KeyS') - keys.has('KeyW'); const len = Math.hypot(x, z); if (len > 1) { x /= len; z /= len; }
  g.focus = keys.has('KeyR') || pad.focus; const crouch = g.focus || keys.has('KeyC') || keys.has('ControlLeft') || g.padCrouch, wants = keys.has('ShiftLeft') || pad.sprint; if (g.tired && g.stamina > 0.35) g.tired = false;
  const moving = !g.hidden && len > 0.1, sprint = moving && wants && !crouch && !g.tired && g.stamina > 0; g.move = !moving ? 'still' : crouch ? 'crouch' : sprint ? 'sprint' : 'walk';
  g.stamina = clamp(g.stamina + (sprint ? -dt / 7 : dt / 9)); if (g.stamina <= 0) g.tired = true; style($('stamina'), 'opacity', g.stamina < 0.99 ? '1' : '0'); style($('stamina').firstElementChild, 'transform', `scaleX(${g.stamina.toFixed(3)})`);
  if (moving) { const fromX = g.pos.x, fromZ = g.pos.z, v = { crouch: 1.25, walk: 2.45, sprint: 4.6 }[g.move] * dt, s = Math.sin(g.yaw), c = Math.cos(g.yaw); g.pos.x += (x * c + z * s) * v; g.pos.z += (z * c - x * s) * v; collide(g.pos); const b = g.bob; g.bob += v * 1.45; if ((g.bob | 0) !== (b | 0)) { const loud = { crouch: 0.06, walk: 0.26, sprint: 0.55 }[g.move]; if (FLOORS[floor].wet) snd.splash(loud * 1.3); else snd.step(loud); const mx = g.pos.x - fromX, mz = g.pos.z - fromZ; if (mx || mz) world.footprint(g.pos, Math.atan2(-mx, -mz)); } }
  g.eye += ((crouch && !g.hidden ? 1.0 : 1.62) - g.eye) * Math.min(1, dt * 9); interact(); g.use = false;
}
function interact() {
  let label = '', act = null; const key = g.pad ? '✕' : 'E';
  if (g.hidden) { label = `${key}  Leave the locker`; act = () => { const l = g.hidden; g.hidden = null; g.pos.set(l.x * C, 0, l.z * C); $('slats').hidden = true; g.beast.feinted = false; snd.locker(); }; }
  else {
    const f = forward(), near = (o, r) => { const dx = o.x - g.pos.x, dz = o.z - g.pos.z, d = Math.hypot(dx, dz); return d < r && (d < 0.8 || (dx * f.x + dz * f.z) / d > 0.45); };
    const fuse = world.fuses.find((o) => !o.taken && near(o.pos, 1.8)), locker = world.lockers.find((o) => near(o.pos, 1.9)), exit = near(world.exit.position, 2.2), jar = g.jarCells.findIndex((c, i) => !c.taken && near(world.jars[i].group.position, 1.7)), lifting = g.fuses === 3 && Math.hypot(world.exit.position.x - g.pos.x, world.exit.position.z - g.pos.z) < 2.6;
    if (lifting && g.lift < 1) { if (!g.called) { g.called = true; snd.power(); hint('The elevator is coming. Calm hearts bring it faster.', 6); speak('door', true); hear(cellOf(g.pos)); mark('Called the elevator'); } g.lift = Math.min(1, g.lift + g.dt / (8 + g.heart.fear * 12)); if (g.lift === 1) snd.pickup(); }
    if (fuse) { label = `${key}  Take the fuse`; act = () => { fuse.taken = true; fuse.core.visible = false; fuse.light.intensity = 0; g.fuses++; snd.pickup(); mark(`Took fuse ${g.fuses} of 3`); medal('spark'); g.beast.wake = Math.min(g.beast.wake, g.t + 5); if (g.fuses === 1 && g.twist !== 'frail' && FLOORS[floor].echo === 'fuse') after(7, wakeEcho); if (g.fuses === 2) { g.flicker = 1; after(1, () => { snd.bang(); hint('The lights are failing. It can climb now.', 5); }); } if (g.fuses === 3) { world.exitLamp.material.emissive.set(0x35ff7a); world.exitLight.color.set(0x35ff7a); snd.power(); hint('The elevator has power. Get back to it.', 7); speak('last', true); hear(cellOf(g.pos)); } else { hint(`${3 - g.fuses} left.`); speak('fuse'); } }; }
    else if (exit) { label = g.fuses === 3 ? (g.lift < 1 ? `Elevator ${Math.floor(g.lift * 100)}%` : `${key}  ${floor === LAST ? 'Leave' : 'Go up'}`) : `Needs ${3 - g.fuses} more fuse${g.fuses === 2 ? '' : 's'}`; if (g.fuses === 3 && g.lift >= 1) act = leave; }
    else if (lifting && g.lift < 1) label = `Elevator ${Math.floor(g.lift * 100)}%`;
    else if (jar >= 0) { label = `${key}  Take the decoy heart`; act = () => { g.jarCells[jar].taken = true; world.jars[jar].group.visible = false; g.decoys++; snd.pickup(); hint(`Drop it with ${g.pad ? '□' : 'Q'}. The Listener will come to it instead of you.`, 5); }; }
    else if (locker && g.twist === 'rust' && g.usedLockers.has(locker)) label = 'Rusted shut';
    else if (locker) { label = `${key}  Hide`; act = () => { g.hidden = locker; g.usedLockers.add(locker); g.hideT = g.t; g.yaw = Math.atan2(locker.dx, locker.dz); g.pitch = 0; $('slats').hidden = false; snd.locker(); mind.hid(); const b = g.beast; if (b.mode === 'chase' && b.pos.distanceTo(at(locker)) < 3.2) b.pull = 1.2; else if (b.mode === 'chase') { b.mode = 'search'; b.checked = false; b.checking = null; b.target = { x: locker.x, z: locker.z }; b.until = g.t + 14; } if (!g.saidHide) { g.saidHide = true; hint('Slow your heart. It is listening at the door.', 5); } }; }
  }
  say('prompt', label); if (g.use && act) act();
}
/** The next cell on the way there. The same answer holds until someone enters another cell or a living wall moves. */
function route(from, to) { const id = [from.x, from.z, to.x, to.z, g.doors].join(); if (g.routeId !== id) { g.routeId = id; g.route = nextStep(g.level, from, to); } return g.route; }
const hear = (c) => { const b = g.beast; if (b.mode !== 'chase') { b.mode = 'investigate'; b.target = c; } };

function stepBeast(dt) {
  const b = g.beast, fear = g.heart.fear, me = cellOf(g.hidden ? at(g.hidden) : g.pos), bc = cellOf(b.pos);
  world.beast.group.visible = b.mode !== 'dormant'; if (b.mode === 'dormant') { if (g.t > b.wake) b.mode = 'patrol'; return; }
  b.scan -= dt; if (b.scan <= 0) { b.scan = 0.2; b.cells = distances(g.level, me)[bc.z][bc.x]; }
  const flat = Math.hypot(b.pos.x - g.pos.x, b.pos.z - g.pos.z), dist = Math.min(b.cells, flat / C + 0.4), radius = hearingRadius({ fear, move: g.move, hidden: !!g.hidden, wet: FLOORS[floor].wet }) * (g.twist === 'thin' ? 1.2 : 1) * (FLOORS[floor].ear ?? 1) * g.rules.ear, lured = !!g.decoy && dist > 1.5 && g.decoy.map[bc.z][bc.x] <= 11, heard = !lured && dist < radius && g.t > g.grace;
  if (lured) { if (b.mode === 'chase') { mark('A decoy fooled it'); medal('glass'); mind.mercy(g.t, 40); speak('lured'); } b.mode = 'investigate'; b.target = g.decoy.cell; b.feint = 0; b.notice = 0; }
  b.notice = clamp(b.notice + (heard ? dt * (0.32 + 1.3 * (1 - dist / (radius + 0.01))) : -dt * 0.3)); let speed = 1.45; b.hush = false; mind.observe(me, fear, g.t, dt, b.mode === 'chase');
  if (g.hidden) { if (heard && dist < 1.9 && fear > 0.45) b.pull += dt * 0.32 * (0.5 + fear); else b.pull = Math.max(0, b.pull - dt * 0.4); if (b.pull >= 1 && flat < 3.4) return caught(true); }
  if (b.mode !== 'chase') {
    if (heard && b.notice > 0.35 && (b.mode === 'patrol' || b.mode === 'search')) { b.mode = 'investigate'; b.target = me; snd.click(b.pos); }
    if (b.mode === 'investigate' && heard) b.target = me;
    if (!g.hidden && b.notice >= 1 && dist < (mind.mood(g.t) === 'relief' ? 2 : 4.2)) { b.mode = 'chase'; b.chaseT = b.quiet = 0; g.chases = (g.chases ?? 0) + 1; snd.roar(b.pos); snd.stinger(); rumble(1, 1, 500); g.sim.jolt(0.35); mark('It found you'); }
  }
  if (b.mode === 'chase') { b.chaseT += dt; speed = b.chaseT < 1.3 ? 0 : (2.95 + fear * 0.5) * g.rules.speed; b.target = heard ? me : b.target ?? me; b.quiet = heard ? 0 : b.quiet + dt; if (b.quiet > 1.5 + fear * 2) { b.mode = 'search'; b.checked = false; b.checking = null; b.target = mind.predict(g.level, me, 2); b.until = g.t + 8; b.notice = 0; mark('You lost it'); medal('slip'); mind.mercy(g.t, 40); speak('lost'); } }
  if (b.mode === 'investigate') { speed = 2.3; if (bc.x === b.target.x && bc.z === b.target.z) { b.mode = 'search'; b.checked = false; b.checking = null; b.until = g.t + rand(7, 12); if (g.hidden && dist < 2.5) speak('hiding'); } }
  if (b.mode === 'search') { speed = 1.15; if (g.t > b.until) { b.mode = 'patrol'; b.target = null; b.tactic = null; if (g.hidden && !b.feinted && Math.random() < 0.25 + mind.lockerHunch() * 0.6) startFeint(me); } else if (!b.target || (bc.x === b.target.x && bc.z === b.target.z)) { if (b.checking) knock(b.checking); const near = !b.checked && Math.random() < mind.lockerHunch() ? lockerNear(bc) : null; b.checking = near; if (near) { b.checked = true; b.target = { x: near.x, z: near.z }; } else { const o = DIRS.map(([x, z]) => ({ x: bc.x + x, z: bc.z + z })).filter((c) => open(c.x, c.z)); b.target = o[(Math.random() * o.length) | 0]; } } }
  if (b.mode === 'patrol') speed = patrol(b, bc, me, dist, fear);
  const direct = b.mode === 'chase' && !g.hidden && flat < 4 && sees(b.pos, g.pos), n = route(bc, b.target ?? bc), goal = direct ? g.pos : at(n), dx = goal.x - b.pos.x, dz = goal.z - b.pos.z, d = Math.hypot(dx, dz);
  if (d > 0.06) { const v = Math.min(d, speed * dt); b.pos.x += (dx / d) * v; b.pos.z += (dz / d) * v; const turn = Math.atan2(dx, dz) - world.beast.group.rotation.y; world.beast.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7); }
  b.speed += ((d > 0.06 ? speed : 0) - b.speed) * Math.min(1, dt * 6); b.rage += ((b.mode === 'chase' ? 1 : 0) - b.rage) * Math.min(1, dt * 5);
  const climbs = b.hush && b.mode === 'patrol' && !b.feint && (b.tactic === 'stalk' || b.tactic === 'ambush') && g.fuses > 0; if (b.ceil > 0.9 && !climbs && !b.fell) { b.fell = true; snd.thud({ x: b.pos.x, y: 0.2, z: b.pos.z }); } if (climbs) b.fell = false;
  b.ceil = clamp((b.ceil ?? 0) + (climbs ? dt : -dt) / 0.45); const lean = b.ceil * b.ceil * (3 - 2 * b.ceil);
  world.beast.group.position.set(b.pos.x, H * lean, b.pos.z); world.beast.group.rotation.z = Math.PI * lean; world.beast.animate(dt, b.speed, b.rage, { crawl: b.mode === 'chase' && b.chaseT < 1.1 ? 0 : Math.max(b.rage, lean), open: b.mode === 'chase' && b.chaseT < 1.3 ? 1.5 : Math.max(b.rage, lean * 0.6) });
  const ear = { x: b.pos.x, y: 1.7, z: b.pos.z }; b.step += b.speed * dt; if (b.step > 0.95) { b.step = 0; if (FLOORS[floor].wet && !(b.ceil > 0.5)) { world.ripple(b.pos, 1.6); snd.splash(b.hush ? 0.35 : 0.9, { ...ear, y: 0.3 }); } if (b.ceil > 0.5) snd.drip({ ...ear, y: 2.7 }); else if (b.hush) snd.step(0.22, ear); else snd.beastStep(ear, b.mode === 'chase'); if (flat < 6) rumble(0.25 * (1 - flat / 6), 0.1, 60); }
  b.click -= dt; if (b.click < 0) { b.click = b.hush ? rand(9, 14) : rand(3, 8); if (!b.hush || Math.random() < 0.5) snd.click(ear); } snd.place(snd.beastPan, ear); snd.ramp(snd.breath, (0.55 + Math.sin(g.t * 2.2) * 0.4) * (b.hush ? 0.3 : 1), 0.15); snd.ramp(snd.dread, b.mode === 'chase' ? 0.7 : clamp(1 - flat / 9) * 0.25, 0.5);
  if (!g.hidden && flat < 0.95 && b.mode === 'chase' && g.t > g.grace) caught(false);
}

/** Patrol: carry out the current tactic. Returns walking speed. */
function patrol(b, bc, me, dist, fear) {
  const there = b.target && bc.x === b.target.x && bc.z === b.target.z;
  if (b.feint) { // walk off loudly, creep back, wait by the locker
    if (!g.hidden) { b.feint = 0; b.tactic = null; return 1.45; }
    if (b.feint === 1 && there) { b.feint = 2; b.target = { x: g.hidden.x, z: g.hidden.z }; } else if (b.feint === 2 && there) { b.feint = 3; b.wait = g.t + 8; } else if (b.feint === 3 && g.t > b.wait) { b.feint = 0; b.tactic = null; b.target = null; mind.reliefUntil = g.t + 14; }
    b.hush = b.feint > 1; return b.feint === 3 ? 0 : b.feint === 2 ? 1.7 : 2;
  }
  if (!b.tactic || g.t > b.tacticEnd) {
    if (b.tactic && !b.spoiled) { const before = g.heart.windowStat(b.tacticAt - 10, b.tacticAt), after = g.heart.windowStat(b.tacticAt + 3, g.t); if (before && after) mind.learn(b.tactic, after.mean - before.mean); }
    b.tactic = mind.choose(g.t); b.tacticAt = g.t; b.tacticEnd = g.t + rand(24, 38); b.spoiled = false; b.target = null;
  }
  const pick = () => { b.target = mind.target(g.level, b.tactic, { me, beast: bc, fear, t: g.t, goals: g.fuses === 3 ? [g.level.start] : world.fuses.filter((f) => !f.taken).map((f) => ({ x: f.x, z: f.z })) }); };
  if (b.tactic === 'stalk') { b.hush = true; if (dist >= 3 && dist <= 5) return 0; if (!b.target || there) pick(); return 2; }
  if (b.tactic === 'ambush') { if (!b.target) pick(); b.hush = dist < 9; return there ? 0 : 2; }
  if (!b.target || there) pick(); return b.tactic === 'cutoff' ? 1.9 : 1.45;
}
function startFeint(me) { const b = g.beast, d = distances(g.level, me), o = g.level.cells.filter((c) => d[c.z][c.x] === 4 || d[c.z][c.x] === 5); if (!o.length) return; b.feint = 1; b.feinted = true; b.tactic = 'roam'; b.target = o[(Math.random() * o.length) | 0]; }
function lockerNear(c) { const d = distances(g.level, c); return world.lockers.filter((l) => d[l.z][l.x] <= 5).sort((a, b) => d[a.z][a.x] - d[b.z][b.x])[0]; }
/** It tests a locker. A calm heart survives this; a loud one may not. */
function knock(l) { snd.bang({ x: l.pos.x, y: 1.4, z: l.pos.z }); if (g.hidden === l) { rumble(1, 0.7, 260); g.hurt = 0.25; after(0.4, () => { if (!g.over) g.hurt = 0; }); g.sim.jolt(0.15); if (g.heart.fear > 0.45) g.beast.pull += 0.35; mark('It hit your locker'); after(6, () => { if (g.hidden === l && !g.over) medal('breath'); }); } }

function caught(fromLocker, byEcho = false) {
  const m = byEcho ? world.echo : world.beast; if (byEcho) { world.beast.group.visible = false; world.echo.pose(); }
  g.lives--; g.caughtN++; g.over = true; g.hurt = 1; g.hidden = null; $('slats').hidden = true; snd.roar(); snd.scream(); snd.stinger(); rumble(1, 1, 900); g.by = m; g.sim.jolt(0.6); mark(byEcho ? 'The Echo reached you' : fromLocker ? 'It heard you in the locker' : 'It caught you');
  const b = byEcho ? g.echo : g.beast, f = new THREE.Vector3(b.pos.x - g.pos.x, 0, b.pos.z - g.pos.z); if (f.lengthSq() < 0.01) f.set(0, 0, 1); f.normalize(); const reach = byEcho ? 0.62 : 0.95; b.pos.set(g.pos.x + f.x * reach, 0, g.pos.z + f.z * reach); g.yaw = Math.atan2(-f.x, -f.z); g.pitch = byEcho ? 0.05 : 0.2; g.eye = 1.62;
  m.group.visible = true; m.group.position.copy(b.pos); m.group.rotation.set(0, Math.atan2(-f.x, -f.z), 0); g.beast.ceil = 0; g.torch = true;
  after(1.15, () => { g.black = 1; snd.ramp(snd.dread, 0, 0.1);
    if (g.lives <= 0) return after(1.6, () => finish('dead'));
    after(2.6, () => { const d = distances(g.level, cellOf(g.pos)), far = g.level.cells.filter((c) => d[c.z][c.x] > 8 && !g.level.fuses.some((q) => q.x === c.x && q.z === c.z)), here = cellOf(g.pos), c = far[(Math.random() * far.length) | 0]; g.beast.pos.copy(at(here)); g.pos.copy(at(c, 1.62)); restEcho(20); Object.assign(g.beast, { mode: 'patrol', target: null, tactic: null, feint: 0, notice: 0, pull: 0, quiet: 0 }); g.grace = g.t + 14; mind.mercy(g.t, 35); g.over = false; g.black = 0; g.hurt = 0; g.by = null; g.stamina = 1; speak('caught', true); hint(g.lives === 1 ? 'You were let go. Next time it will not let go.' : `You were let go. ${g.lives} lives left. You keep your fuses.`, 6); }); });
}

// ---------- the Echo: one step for every beat of your heart, unless light holds it ----------
function restEcho(s = 12) { const e = g.echo, d = distances(g.level, cellOf(g.pos)), far = g.level.cells.filter((c) => d[c.z][c.x] >= 9); e.pos.copy(at(far[(Math.random() * far.length) | 0] ?? g.level.creature)); e.from = null; e.away = g.t + s; }
function wakeEcho() { if (g.echo.awake) return; if (g.over) return after(5, wakeEcho); g.echo.awake = true; restEcho(0); snd.scream(0.35); hint('Something else woke up. It moves when your heart beats.', 6); after(7, () => hint('Your flashlight holds it still.', 5)); mark('The Echo woke up'); speak('echo', true); }
function echoLit() {
  const e = g.echo; if (!g.torch || g.focus || g.hidden || g.dark > g.t || g.flicker > 0) return false;
  const f = forward(), dx = e.pos.x - g.pos.x, dz = e.pos.z - g.pos.z, d = Math.hypot(dx, dz); return d < 11 && (dx * f.x + dz * f.z) / (d || 1) > 0.86 && sees(g.pos, e.pos);
}
function echoStep() {
  const e = g.echo; if (!e.awake || g.over || g.t < e.away || g.t < g.grace || echoLit()) return;
  const c = cellOf(e.pos), me = cellOf(g.pos), flat = Math.hypot(e.pos.x - g.pos.x, e.pos.z - g.pos.z); if (g.hidden && flat < 3.4) { e.waits = (e.waits ?? 0) + 1; world.echo.pose(); snd.crack({ x: e.pos.x, y: 1.3, z: e.pos.z }); if (e.waits > 8) { e.waits = 0; restEcho(14); } return; }
  const goal = flat < 3.6 && sees(e.pos, g.pos) ? g.pos : at(nextStep(g.level, c, me)), dx = goal.x - e.pos.x, dz = goal.z - e.pos.z, d = Math.hypot(dx, dz) || 1, stride = Math.min(d, 0.6 * g.rules.stride);
  e.from = e.pos.clone(); e.to = new THREE.Vector3(e.pos.x + (dx / d) * stride, 0, e.pos.z + (dz / d) * stride); e.move = 0; world.ripple(e.pos, 1.2); e.face = Math.atan2(g.pos.x - e.pos.x, g.pos.z - e.pos.z); world.echo.pose(); if (flat < 16) snd.crack({ x: e.pos.x, y: 1.3, z: e.pos.z });
}
function stepEcho(dt) {
  const e = g.echo; if (!e.awake) return; const m = world.echo; m.group.visible = g.t >= e.away; if (!m.group.visible) return; const lit = echoLit();
  if (e.from) { e.move = Math.min(1, e.move + dt * 9); e.pos.lerpVectors(e.from, e.to, e.move); if (e.move === 1) e.from = null; }
  m.group.position.copy(e.pos); if (e.face !== undefined && !lit) m.group.rotation.y = e.face; m.animate(dt, g.beat, lit && !e.from); const flat = Math.hypot(e.pos.x - g.pos.x, e.pos.z - g.pos.z);
  if (lit && !e.seen && flat < 8) { e.seen = true; snd.stinger(); g.sim.jolt(0.25); mark('You saw the Echo'); }
  if (!g.hidden && g.t > g.grace && flat < (lit ? 0.55 : 0.85)) caught(false, true);
}
// ---------- decoys ----------
function dropDecoy() {
  if (g.over || g.hidden || g.decoy) return; if (!g.decoys) return hint('No decoy hearts left.', 2); g.decoys--; const f = forward(), p = { x: g.pos.x + f.x * 0.6, z: g.pos.z + f.z * 0.6 }; collide(p, 0.2); const cell = cellOf(p), j = world.jars[3];
  j.group.position.set(p.x, FLOORS[floor].wet ? 0.17 : 0, p.z); j.group.visible = true; g.decoy = { cell, map: distances(g.level, cell), until: g.t + (g.twist === 'thin' ? 30 : 15), at: { x: p.x, y: 0.3, z: p.z } }; mark('Dropped a decoy'); snd.locker(); hint('Go. It is listening to that one.', 3);
}
function stepDecoy() {
  for (const j of world.jars) j.heart.scale.setScalar(1 + g.beat * 0.25); const d = g.decoy; if (!d || g.t < d.until) return;
  g.decoy = null; world.jars[3].group.visible = false; snd.glass(d.at); if (Math.hypot(g.beast.pos.x - d.at.x, g.beast.pos.z - d.at.z) < 3) snd.roar({ ...d.at, y: 1.5 });
}

/** The Nest: some walls are doors, and they answer to the player's pulse. */
function stepGates() {
  if (!world.gates.length) return; const fear = g.heart.fear, inside = [g.pos, g.beast.pos, g.echo.pos].map((p) => key(cellOf(p)));
  for (const q of world.gates) {
    const d = Math.hypot(q.pos.x - g.pos.x, q.pos.z - g.pos.z), want = gateWants({ open: q.open, near: d < C * 1.7 && !g.hidden, far: d > C * 3.5, fear, occupied: inside.includes(key(q)) });
    if (want !== q.open) { q.open = want; snd.flesh({ x: q.pos.x, y: 1.4, z: q.pos.z }, want); if (want && !g.saidGate) { g.saidGate = true; hint('It opened because you are calm.', 5); } }
    else if (!want && d < C * 1.1 && fear >= 0.3 && g.t > (g.gateHint ?? 0)) { g.gateHint = g.t + 25; hint('This wall is alive. Calm down and it will open.', 5); }
    const row = g.level.grid[q.z], cell = q.open ? (q.k > 0.6 ? 0 : row[q.x]) : 1; if (row[q.x] !== cell) { row[q.x] = cell; g.doors++; }
  }
}
/** The same warning whether or not anything follows it. */
function omen() { g.flicker = Math.max(g.flicker, 0.35); snd.omen(); }
/** Somewhere behind the walls, never in view. */
function unseenSpot() { const a = g.yaw + Math.PI / 2 + Math.random() * Math.PI, r = rand(5, 9); return { x: g.pos.x - Math.sin(a) * r, y: rand(0.3, 2.8), z: g.pos.z - Math.cos(a) * r }; }
function stepSense(dt) {
  const list = []; if (g.focus) { const add = (id, pos, color, size, label, y) => list.push({ id, pos, color, size, label, y });
    if (g.beast.mode !== 'dormant') add('l', g.beast.pos, '#e5533d', 1, 'Listener', g.beast.ceil > 0.5 ? 2.4 : 1.4); if (g.echo.awake && world.echo.group.visible) add('e', g.echo.pos, '#ff9a8a', 0.9, 'Echo');
    world.fuses.forEach((f, i) => f.taken || add('f' + i, f.pos, '#ff8a2c', 0.35, 'Fuse', 1)); g.jarCells.forEach((c, i) => c.taken || add('j' + i, world.jars[i].group.position, '#4fd6b0', 0.25, 'Decoy', 0.2)); add('x', world.exit.position, '#e9e4d8', 0.6, 'Elevator'); }
  sense.update(dt, g.focus && !g.over, cam, list);
}

function scare(e) {
  g.events.push(e); g.beast.spoiled = true; const f = forward(), behind = { x: g.pos.x - f.x * 2.4, y: 1.6, z: g.pos.z - f.z * 2.4 };
  if (e.kind === 'whisper') { const s = Math.random() < 0.5 ? 1 : -1; snd.whisper({ x: g.pos.x + f.z * s * 0.7, y: 1.65, z: g.pos.z - f.x * s * 0.7 }); }
  if (e.kind === 'darkness') { g.flicker = 1.3; after(1.3, () => { g.dark = g.t + 6.5; snd.tone(120, 30, 0.7, 0.4); }); after(4.6, () => snd.click({ ...behind })); }
  if (e.kind === 'footsteps') for (let i = 0; i < 6; i++) after(0.5 + i * (0.62 - i * 0.06), () => { const q = forward(), r = 5.5 - i * 0.8; snd.step(0.9, { x: g.pos.x - q.x * r, y: 0.1, z: g.pos.z - q.z * r }); });
  if (e.kind === 'silence') { g.quietBed = 6; after(6, () => { snd.bang(behind); g.flicker = 0.7; rumble(1, 0.6, 320); g.sim.jolt(0.12); }); }
  if (e.kind === 'figure') { const c = g.level.cells.map((q) => ({ q, d: Math.hypot(q.x * C - g.pos.x, q.z * C - g.pos.z) })).filter(({ q, d }) => d > 5 && d < 15 && ((q.x * C - g.pos.x) * f.x + (q.z * C - g.pos.z) * f.z) / d > 0.88 && sees(g.pos, at(q))).sort((a, b) => b.d - a.d)[0]; if (c) { world.figure.group.position.copy(at(c.q)); world.figure.group.rotation.y = Math.atan2(g.pos.x - c.q.x * C, g.pos.z - c.q.z * C); world.figure.group.visible = true; g.figureT = 3; g.flicker = 0.4; after(0.35, () => { snd.stinger(); rumble(0.9, 0.7, 260); }); } else { snd.whisper(behind); } }
  g.sim.jolt({ whisper: 0.12, darkness: 0.2, footsteps: 0.22, silence: 0.26, figure: 0.32 }[e.kind]); after(9, () => g.heart.fear > 0.3 && speak('scare'));
}

function stepWorld(dt) {
  g.glow += (g.beat > 0.35 ? 1 - g.glow : -g.glow) * Math.min(1, dt * (g.beat > 0.35 ? 9 : 2.2)); // a soft swell, not a flash: at high rates it never gets fully dark
  const due = g.later.filter((l) => l.t <= g.t); g.later = g.later.filter((l) => l.t > g.t); for (const l of due) l.fn(); if (state !== 'play') return; g.flicker = Math.max(0, g.flicker - dt); const wasQuiet = g.quietBed > 0; g.quietBed = Math.max(0, g.quietBed - dt); snd.ramp(snd.bed, wasQuiet ? 0 : 1, wasQuiet ? 0.3 : 1);
  if (g.figureT > 0) { g.figureT -= dt; world.figure.animate(dt, 0, 0); const d = world.figure.group.position.distanceTo(g.pos); if (g.figureT <= 0 || d < 4) { g.figureT = 0; world.figure.group.visible = false; g.flicker = 0.35; } }
  const fear = g.heart.fear, dark = g.dark > g.t, jitter = g.flicker > 0 ? (Math.sin(g.t * 31) > 0.1 ? 0.25 : 0.95) : 1; world.light(g.pos, (dark ? 0 : jitter) * (g.twist === 'dark' && g.fuses < 3 ? 0.06 : [1, 0.85, 0.5, 0.95][g.fuses]) * (g.pacing.phase === 'relax' ? 1.2 : 1 - g.pacing.tension * 0.2) * (FLOORS[floor].key === 'engine' ? 0.1 + g.glow * 1.5 : 0.62 + g.beat * 0.25 * (0.3 + fear)), g.fuses === 3); world.live(dt, g.glow); world.peek.intensity = g.hidden ? 7 : 0; if (g.hidden) world.peek.position.set(g.hidden.x * C - g.hidden.dx * 0.6, 2.7, g.hidden.z * C - g.hidden.dz * 0.6);
  const shake = fear * 0.006 + g.hurt * 0.045, bob = Math.sin(g.bob * Math.PI) * 0.035;
  if (g.hidden) cam.position.set(g.hidden.pos.x - g.hidden.dx * 0.32, 1.6, g.hidden.pos.z - g.hidden.dz * 0.32); else cam.position.set(g.pos.x, g.eye + bob, g.pos.z);
  cam.rotation.set(g.pitch + rand(-shake, shake), g.yaw + rand(-shake, shake), Math.sin(g.bob * Math.PI * 0.5) * 0.004); cam.updateMatrixWorld();
  const dir = cam.getWorldDirection(new THREE.Vector3()), near = clamp(1 - g.beast.pos.distanceTo(g.pos) / 7), sputter = near > 0.2 && Math.sin(g.t * 23) * Math.sin(g.t * 7.1) > 0.75 - near * 0.4 ? 0.35 : 1;
  if (g.over && g.black === 0 && g.by) { // hold its face right in front of yours
    const m = g.by, echo = !!m.pose, near = echo ? 0.6 : 0.74; world.peek.position.copy(cam.position).addScaledVector(dir, 0.22).y -= 0.42; world.peek.intensity = 1.1; m.group.updateMatrixWorld(true); const h = m.head.getWorldPosition(new THREE.Vector3()), want = cam.position.clone().addScaledVector(dir, near); want.y += echo ? -0.06 : 0.09; m.group.position.add(want.sub(h)); if (echo) m.light.intensity = 0.5;
  }
  world.torch.intensity = g.over ? 1.6 : g.torch && !g.focus && !dark && !g.hidden ? 42 * jitter * sputter * (FLOORS[floor].torch ?? 1) : 0; const right = new THREE.Vector3(-dir.z, 0, dir.x); world.torch.position.copy(cam.position).addScaledVector(right, 0.2).add(new THREE.Vector3(0, -0.2, 0)); world.torch.target.position.copy(cam.position).addScaledVector(dir, 6);
  snd.listener(cam.position, dir); for (const f of world.fuses) f.core.rotation.y += dt; const o = +$('black').style.opacity || 0; if (o !== g.black) $('black').style.opacity = Math.abs(g.black - o) < 0.01 ? g.black : o + (g.black - o) * Math.min(1, dt * 7);
}
/** Fill in the map, and speak up when the player is walking in circles. */
function stepMap(dt) {
  const c = cellOf(g.pos), k = key(c);
  if (open(c.x, c.z) && k !== g.cellKey) {
    g.cellKey = k; const before = g.visited.get(k), been = before !== undefined && g.t - before > 15; reveal(g.level, c, g.seen); g.visited.set(k, g.t);
    g.circles = been ? g.circles + 1 : before === undefined ? 0 : g.circles;
    if (g.circles >= 3 && g.t > g.circleHint && g.fuses < 3 && g.beast.mode !== 'chase') {
      const n = wayToUnexplored(g.level, c, g.seen); g.circleHint = g.t + 25; g.circles = 0;
      if (n) { const f = forward(), dx = n.x - c.x, dz = n.z - c.z, ahead = dx * f.x + dz * f.z, right = dz * f.x - dx * f.z; hint(`You have been here before. Try ${Math.abs(ahead) >= Math.abs(right) ? (ahead > 0 ? 'straight ahead' : 'going back') : right > 0 ? 'right' : 'left'}.`, 5); } else hint('You have been here before.', 4);
    }
  }
  g.mapT -= dt; if (mapOn && g.mapT <= 0) { g.mapT = 0.08; drawMap($('map'), { level: g.level, seen: g.seen, visited: g.visited, pos: g.pos, yaw: g.yaw, fuses: world.fuses, lockers: world.lockers, jars: g.jarCells, gates: world.gates, powered: g.fuses === 3, C }); }
}
function stepHud() {
  hide('map', !mapOn || g.over); const fear = g.heart.fear; say('bpm', String(Math.round(measured()))); say('state', g.lost ? 'no signal' : (useBand ? '' : 'simulated, ') + (fear < 0.25 ? 'calm' : fear < 0.55 ? 'uneasy' : fear < 0.8 ? 'afraid' : 'it hears you')); style($('heart').firstElementChild, 'transform', `scale(${(1 + g.beat * 0.7).toFixed(2)})`);
  say('fuses', `Lives ${g.lives}   Decoys ${g.decoys}   Fuses ${g.fuses} of 3`); hide('breathe', !g.hidden); if (g.hidden) { const air = (g.t - (g.hideT ?? 0)) % 10, inn = air < 4; $('breathe').style.setProperty('--air', inn ? 0.4 + (air / 4) * 0.6 : 1 - ((air - 4) / 6) * 0.6); const t = $('breathe').lastElementChild, now = inn ? 'breathe in' : 'breathe out'; if (t.textContent !== now) t.textContent = now; }
}

// ---------- ending ----------
function finish(how) {
  state = 'report'; sense.reset(); $('card').style.opacity = 0; show('report'); document.exitPointerLock?.(); voice.hush(); snd.ramp(snd.master, 0, 0.5); $('black').style.opacity = 0;
  climb.parts.push(part()); const all = joinParts(climb.parts), r = climb.last; $('progress').textContent = how === 'escaped' ? `${FLOORS[LAST].name} cleared on ${prog.rules.name}: ${starText(r.total)}` : how === 'dead' ? prog.lose(floor, g.fuses) : ''; $('nextGoal').textContent = prog.goal(floor); $('stuck').hidden = !(how === 'dead' && prog.fails[floor] >= 2 && prog.mode !== 'easy'); keep(); drawMedals(climb.won); if (how === 'escaped') mind.mem.cleared++; mind.end(how, g.director.stats); choose(how === 'escaped' ? 0 : floor); const learned = mind.facts(); if (mind.mem.runs === 1) learned.pop(); remember(); knows(); $('learned').replaceChildren(...learned.map((x) => { const li = document.createElement('li'); li.textContent = x; return li; })); $('learnedTitle').hidden = !learned.length;
  const s = all.samples, peak = s.reduce((a, b) => (b.bpm > a.bpm ? b : a), { bpm: g.heart.baseline, t: 0 }), avg = s.length ? s.reduce((a, b) => a + b.bpm, 0) / s.length : g.heart.baseline, fav = g.director.favourite(), favLabel = fav ? SCARES[fav] : null;
  $('verdict').textContent = { escaped: 'You got out.', dead: g.fuses === 3 ? 'So close.' : 'Your heart gave you away.', quit: 'You left early.' }[how]; $('note').textContent = voice.writer.autopsy({ how, rest: g.heart.resting, peak: peak.bpm, seconds: all.t, fuses: all.fuses, chases: all.chases, hides: mind.hidesNow, scare: favLabel });
  $('stats').replaceChildren(...[['Peak', `${Math.round(peak.bpm)} bpm`], ['Average', `${Math.round(avg)} bpm`], ['Resting', `${Math.round(g.heart.resting)} bpm`], ['Survived', clock(all.t)], ['Chases', all.chases], ['Fuses', all.fuses], [how === 'escaped' ? 'Escaped from' : 'Reached', FLOORS[floor].name], ...(mind.calmNow.length ? [['Time to settle', `${Math.round(mind.calmNow.reduce((a, b) => a + b, 0) / mind.calmNow.length)} s`]] : [])].map(([k, v]) => { const d = document.createElement('div'), b = document.createElement('b'), n = document.createElement('span'); b.textContent = v; n.textContent = k; d.append(b, n); return d; }));
  drawReport($('chart'), $('rows'), $('tip'), { samples: s, events: all.events, baseline: g.heart.resting, duration: Math.max(1, all.t) });
  $('source').textContent = useBand ? 'Measured by your band. Wrist readings lag by a few seconds, so “rise” is the peak 3 to 16 seconds after each scare. For entertainment, not medical use.' : 'This pulse was simulated, not measured. Connect the band to see your own.';
}

// ---------- loop ----------
let last = performance.now();
function step(dt) {
  const pad = readPad(); if (state === 'calib') return stepCalibration(dt);
  if (state !== 'play') { if (pad.hit(0)) document.querySelector('.screen:not([hidden]) .primary')?.click(); else if (state === 'pause' && pad.hit(9)) $('resume').click(); return; }
  g.dt = dt; g.t += dt; stepHeart(dt); if (state !== 'play') return; if (!g.over) stepPlayer(dt, pad); if (state !== 'play') return; if (!g.over) { stepBeast(dt); if (!g.over) stepEcho(dt); stepDecoy(); stepGates(); } else if (g.by?.pose) { if (Math.random() < dt * 14) g.by.pose(); g.by.animate(dt, 1, false); } else world.beast.animate(dt, 0, 1, { crawl: 0.12, open: 1.5 });
  if (!g.over) { mind.phase = g.pacing.update(g.t, dt, g.heart.fear, g.beast.mode === 'chase'); if (g.pacing.sound(g.t)) snd.unseen(unseenSpot(), g.pacing.tension); if (g.pacing.omen(g.t)) omen(); }
  if (!g.over) { const e = g.director.update(g.t, g.heart, g.beast.mode === 'chase' || !!g.hidden || g.t < g.grace || mind.mood(g.t) === 'relief'); if (e) { if (e.delay) { omen(); after(e.delay, () => { if (!g.over && !g.hidden && g.beast.mode !== 'chase') scare(e); }); } else scare(e); } if (mind.mood(g.t) === 'press') g.director.next -= dt * 0.8; }
  stepWorld(dt); if (state === 'play') { stepMap(dt); stepSense(dt); stepHud(); }
}
function backdrop(now, dt) {
  const t = now / 1000, thump = Math.max(0, 1 - ((t * 1.1) % 1) * 4); cam.position.set(C, 1.6, C); cam.rotation.set(0, -Math.PI / 2 + 0.28 + Math.sin(t / 5) * 0.03, 0); cam.updateMatrixWorld();
  if (world.level.grid[1][2]) cam.rotation.y = Math.PI + 0.28; const side = world.level.grid[1][2] ? [0, 1] : [1, 0];
  const b = world.beast; b.group.visible = true; b.group.position.set(C + side[0] * 3.1, 0, C + side[1] * 3.1); b.group.rotation.y = Math.atan2(-side[0], -side[1]); b.animate(dt, 0, 0); world.torch.position.copy(cam.position).y -= 0.9; world.torch.target.position.copy(b.group.position).y = 1.7; world.torch.intensity = 24 + thump * 30; world.light(cam.position, 0.2 + thump * 0.3);
}
function frame(now) {
  requestAnimationFrame(frame); const gap = now - last, dt = clamp(gap / 1000, 0, 0.05); last = now; step(dt); if (!ready || state === 'report' || state === 'calib') { smooth.idle(gap); return; }
  if (state === 'pause') { if (still++ % 8) return; } else if (smooth.frame(gap)) { resize(); try { localStorage.setItem('pulse.scale', smooth.scale); } catch { /* found again next time */ } } // in a pause only the film grain moves
  const time = (now / 1000) % 100; if (!g || state === 'title') { backdrop(now, dt); picture.draw(world, time); } else picture.draw(world, time, g.heart.fear, g.beat, g.hurt);
}

// ---------- made when needed ----------
const prepared = new Set(); let work; // floors with everything in place, and the jobs still running
/** Fetch the rest of the program and draw the picture behind the title. Small steps, so the page never stops answering. */
async function boot() {
  requestAnimationFrame(frame); await new Promise((ok) => { requestAnimationFrame(() => setTimeout(ok)); setTimeout(ok, 400); }); // the words come first. A tab in the background never gets a frame, so do not wait long
  ({ THREE, World, C, H, at, Picture, Sense, Voice, drawMap, drawReport, clock } = await import('./later.js')); await breathe();
  const said = advice(); world = new World($('view')); cam = world.camera; picture = new Picture(world.renderer); resize(); if ($('status').textContent === said) $('status').textContent = advice(); await breathe();
  world.beast; await breathe(); world.skin('ward'); await breathe(); const l = makeLevel(7), near = (c) => c.x + c.z < 10; world.build({ ...l, cells: l.cells.filter(near), lockers: l.lockers.filter(near), fuses: [] }); backdrop(last, 0); await breathe(); await picture.warm(world); // one monster and the one corner of a building that can be seen
  ready = true; smooth.rest(20); $('view').classList.add('on'); try { sessionStorage.removeItem('pulse.retry'); } catch { /* nothing to forget */ }
}
/** Make what floor i needs and no floor before it did. Call it while a screen hides the picture. Asking again costs nothing. */
const prepare = (i) => (work = work.then(async () => {
  if (prepared.has(i)) return; const F = FLOORS[i], pause = async (ms) => { await breathe(ms); smooth.rest(); };
  try {
    await world.prepare(F.key, F.echo !== 'none', pause); await picture.warm(world); await pause(); voice ??= new Voice();
    if (!sense) { sense = new Sense($('sense')); for (const life of [1, 0.5]) { sense.warm(cam, 3, life); await pause(80); } sense.reset(); }
  } catch (e) { console.error(e); } // start() makes what is still missing, or tells the player what is wrong
  prepared.add(i);
}));
/** Without the rest of the program there is no game. index.html tries once more, and then tells the player. */
function fail(e) { state = 'title'; show('title'); if ($('sim').disabled) return; $('connect').disabled = $('sim').disabled = true; console.error(e); dispatchEvent(new ErrorEvent('error', { error: e, message: String(e) })); }
/** What to do first, and what will not work here. */
const advice = () => (matchMedia('(hover: none) and (pointer: coarse)').matches ? 'PULSE needs a keyboard and mouse, or a controller. Open this page on a computer.' : [world?.unaided && 'This browser is not using your graphics chip, so the game will be slow. Search its settings for “acceleration”, turn that on and restart the browser.', HeartBand.supported ? 'Turn on heart rate broadcast on the band first.' : 'This browser cannot connect to a heart rate band. Play with a simulated pulse, or open this page in Chrome or Edge to use your own.'].filter(Boolean).join(' '));
if (!HeartBand.supported) { $('connect').classList.remove('primary'); $('sim').classList.add('primary'); } $('connect').disabled = $('sim').disabled = false; $('status').textContent = advice(); // from here on the page answers the player. Until now index.html did the talking
work = boot(); work.catch(fail);
if (new URLSearchParams(location.search).has('test')) window.__pulse = { get ready() { return ready; }, prepare, prepared, smooth, get picture() { return picture; }, get prog() { return prog; }, resetProgress: () => (prog = new Progress(null)), chooseMode, FLOORS, leave, get floor() { return floor; }, get climb() { return climb; }, beatClock, snd, get sense() { return sense; }, dropDecoy, wakeEcho, echoLit, startFeint, knock, get mind() { return mind; }, Mind, setMind: (m) => (mind = m), get g() { return g; }, get state() { return state; }, step, start, finish, get world() { return world; }, get voice() { return voice; }, caught, scare, keys, useBand: (v) => (useBand = v), band };
