// What the player has earned, and how hard the game is. No DOM, so `npm test` can cover it.
import { FLOORS } from './floors.js';
/** ear: how far it hears. speed: how fast it chases. stride: the Echo's step. lives: times you can be caught, plus one. */
export const MODES = {
  easy: { name: 'Easy', text: 'Five lives, three decoys, and monsters that are slower and harder of hearing.', lives: 5, decoys: 3, ear: 0.6, speed: 0.8, stride: 0.75 },
  normal: { name: 'Normal', text: 'Three lives. It hears you, but it gives you room to recover.', lives: 3, decoys: 2, ear: 0.85, speed: 0.93, stride: 0.9 },
  nightmare: { name: 'Nightmare', text: 'Two lives. Sharp ears, fast hands. Only for calm hearts.', lives: 2, decoys: 1, ear: 1.05, speed: 1.04, stride: 1 },
};
export const MEDALS = {
  spark: ['First light', 'Take a fuse'], slip: ['Slipped away', 'Get away from a chase'], glass: ['Glass heart', 'Fool the Listener with a decoy in a chase'], breath: ['Held your breath', 'Stay hidden when it hits your locker'], steady: ['Steady hand', 'Calm down within 10 seconds of a fright'],
  ward: ['Discharged', 'Clear the Ward'], flood: ['Dry land', 'Clear the Flood'], nest: ['Let me through', 'Clear the Nest'], engine: ['Daylight', 'Clear the Engine and get out'],
  ghost: ['Ghost', 'Clear a floor without being chased'], perfect: ['Three stars', 'Earn all three stars on one floor'], climb: ['One breath', 'Climb all four floors in one go'],
  easy: ['Survivor', 'Clear every floor, on any difficulty'], normal: ['Hunter', 'Clear every floor on Normal or harder'], nightmare: ['Heart of stone', 'Clear every floor on Nightmare'],
};
const ORDER = Object.keys(MODES), CALM = 0.4;
/** One star for getting out, one for never being caught, one for a calm heart. */
export const starsFor = ({ caught, fear }) => ({ total: 1 + (caught === 0) + (fear < CALM), untouched: caught === 0, calm: fear < CALM });
export class Progress {
  constructor(saved) {
    const s = saved?.v === 1 ? saved : {}, num = (x, max) => (Number.isInteger(x) && x >= 0 ? Math.min(max, x) : 0);
    this.mode = Object.hasOwn(MODES, s.mode ?? '') ? s.mode : 'normal'; this.medals = Array.isArray(s.medals) ? [...new Set(s.medals.filter((m) => Object.hasOwn(MEDALS, m)))] : [];
    const table = (o, max) => Object.fromEntries(ORDER.map((m) => [m, FLOORS.map((_, i) => num(o?.[m]?.[i], max))])); this.stars = table(s.stars, 3); this.best = table(s.best, 3); this.fails = FLOORS.map((_, i) => num(s.fails?.[i], 99));
  }
  save() { const { mode, medals, stars, best, fails } = this; return { v: 1, mode, medals, stars, best, fails }; }
  get rules() { return MODES[this.mode]; }
  /** Returns the medal's name the first time, else null. */
  award(id) { if (this.medals.includes(id)) return null; this.medals.push(id); return MEDALS[id][0]; }
  /** Repeated defeats on a floor earn extra decoys there, until it is cleared. */
  help(floor) { return Math.min(2, Math.floor(this.fails[floor] / 2)); }
  /** Best stars on a floor on any difficulty. */
  shown(floor) { return Math.max(...ORDER.map((m) => this.stars[m][floor])); }
  /** A floor was cleared. Returns its stars and the medals it brought. */
  clear(floor, { caught, fear, chases, whole }) {
    const s = starsFor({ caught, fear }), before = this.stars[this.mode][floor], won = []; this.stars[this.mode][floor] = Math.max(before, s.total); this.fails[floor] = 0; const give = (id) => this.award(id) && won.push(id);
    give(FLOORS[floor].key); if (!chases) give('ghost'); if (s.total === 3) give('perfect'); if (whole) give('climb');
    ORDER.forEach((id, k) => { if (FLOORS.every((_, f) => ORDER.slice(k).some((m) => this.stars[m][f]))) give(id); }); return { ...s, before, won };
  }
  /** A floor was lost. Returns one true, encouraging sentence. */
  lose(floor, fuses) {
    const before = this.best[this.mode][floor], n = ++this.fails[floor], name = FLOORS[floor].name; this.best[this.mode][floor] = Math.max(before, fuses);
    if (fuses === 3) return `You had all three fuses in ${name}. Only the elevator was left.`;
    if (fuses > before) return `${fuses} of 3 fuses. Your best yet in ${name}.`;
    return n === 1 ? `${fuses} of 3 fuses in ${name}. Now you know what it sounds like.` : `${fuses} of 3 fuses. Your best in ${name} is ${Math.max(before, fuses)}.`;
  }
  /** Something within reach to aim for next. */
  goal(floor) { const first = ['spark', 'slip', 'steady', 'breath', FLOORS[floor].key, 'glass', 'ghost', 'perfect', 'climb', 'easy', 'normal', 'nightmare'].find((m) => !this.medals.includes(m)); return first ? `Next medal: ${MEDALS[first][0]}. ${MEDALS[first][1]}.` : 'You have every medal. It has nothing left to teach you.'; }
}
export const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
