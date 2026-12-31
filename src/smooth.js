// Keeps the game smooth on slow graphics chips: when frames come too slowly it draws fewer pixels, and more again when there is room.
// No DOM, so `npm test` can cover it.
const LOWEST = 0.5, SLOW = 19, clamp = (v, a, b) => Math.min(b, Math.max(a, v)); // pixels per point; milliseconds per frame, a little under 60 a second
export class Smooth {
  /** most: the sharpest this screen can use. scale: where the last visit ended. */
  constructor(most = 1, scale = most) { this.most = most; this.scale = clamp(scale || most, LOWEST, most); this.goal = SLOW; this.idles = []; this.test = null; this.upWait = 8; this.nextUp = 3; this.cutWait = 15; this.nextCut = 0; this.rest(); }
  /** The window moved to a sharper or coarser screen. */
  limit(most) { const full = this.scale === this.most; this.most = most; this.scale = clamp(full ? most : this.scale, LOWEST, most); }
  /** Forget the last moments, because something else held up the game. */
  rest(skip = 4) { this.gaps = []; this.total = 0; this.skip = skip; }
  /** Time between frames while nothing is drawn: as fast as this screen, or its battery saver, will ever go. */
  idle(ms) { this.idles.push(ms); if (this.idles.length < 40) return; const best = this.idles.sort((a, b) => a - b)[10]; this.idles = []; if (best < 60) this.goal = Math.max(SLOW, best * 1.15); } // the quicker ones, because loading holds up the others
  #to(scale) { const was = this.scale; this.scale = clamp(scale > this.most * 0.96 ? this.most : scale, LOWEST, this.most); this.rest(8); return this.scale !== was; }
  /** Call after every drawn frame with the milliseconds since the one before. True when `scale` changed. */
  frame(ms) {
    if (ms > 250) { this.rest(); return false; } if (this.skip > 0) { this.skip--; return false; }
    this.gaps.push(ms); this.total += ms; if (this.total < 700 || this.gaps.length < 12) return false;
    const kept = this.gaps.sort((a, b) => a - b).slice(0, Math.ceil(this.gaps.length * 0.9)), avg = kept.reduce((a, b) => a + b, 0) / kept.length, test = this.test, s = this.total / 1000; // a few stutters say nothing about the graphics chip
    this.rest(0); this.test = null; this.nextUp -= s; this.nextCut -= s;
    if (test?.up) { if (avg > this.goal * 0.94) { this.upWait = Math.min(240, this.upWait * 2); this.nextUp = this.upWait; return this.#to(test.scale); } this.upWait = Math.max(8, this.upWait / 2); }
    if (test && !test.up && avg > test.avg * 0.93) { // fewer pixels did not help
      if (!test.again && this.scale > LOWEST) { this.test = { ...test, again: true }; return this.#to(this.scale * 0.7); } // screens that wait for each other's frames can hide a gain, so look once more
      this.nextCut = this.cutWait; this.cutWait = Math.min(240, this.cutWait * 2); return this.#to(test.scale); // it is not the graphics chip that is slow
    }
    if (avg > this.goal) { if (this.scale <= LOWEST || this.nextCut > 0) return false; this.test = { avg, scale: this.scale }; this.nextUp = Math.max(this.nextUp, this.upWait); return this.#to(this.scale * clamp(Math.sqrt(this.goal / avg), 0.6, 0.92)); }
    if (avg < this.goal * 0.94 && this.scale < this.most && this.nextUp <= 0) { this.test = { up: true, scale: this.scale }; this.nextUp = 2; return this.#to(this.scale * 1.15); }
    return false;
  }
}
