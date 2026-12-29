// The rhythm of a run: build, peak, relax. Reasons and sources are in docs/RESEARCH.md.
export class Pacing {
  constructor(rand = Math.random) { this.rand = rand; this.phase = 'build'; this.tension = 0; this.since = 0; this.length = 45 + rand() * 30; this.nextSound = 12; this.nextOmen = 30; this.rest = 25; }
  #enter(phase, t) { this.phase = phase; this.since = t; if (phase === 'build') { this.tension = 0; this.length = 45 + this.rand() * 40; this.nextSound = t + 6; this.nextOmen = t + 10 + this.rand() * 20; } if (phase === 'relax') { this.tension = 0; this.rest = 16 + this.rand() * 12; } }
  update(t, dt, fear, chased) {
    const age = t - this.since;
    if (this.phase === 'build') { this.tension = Math.min(1, this.tension + dt / this.length + Math.max(0, fear - 0.3) * dt * 0.02); if (chased || (this.tension >= 1 && fear > 0.4) || fear > 0.85) this.#enter('peak', t); else if (this.tension >= 1 && age > this.length + 30) this.#enter('relax', t); }
    else if (this.phase === 'peak') { this.tension = 1; if (chased) this.calmAt = t; if (!chased && t - Math.max(this.since, this.calmAt ?? 0) > 10) this.#enter('relax', t); }
    else if (chased) this.#enter('peak', t);
    else if (age > this.rest && (fear < 0.5 || age > 45)) this.#enter('build', t); // wait for the body to settle, within reason
    return this.phase;
  }
  /** Unseen sounds, closer together as tension grows, never on a steady beat. */
  sound(t) { if (this.phase !== 'build' || t < this.nextSound) return false; this.nextSound = t + (5 - Math.log(1 - this.rand() * 0.95) * 9) * (1.35 - this.tension * 0.7); return true; }
  /** A warning sign with nothing behind it. */
  omen(t) { if (this.phase !== 'build' || t < this.nextOmen) return false; this.nextOmen = t + 25 + this.rand() * 40; return true; }
}

/** Each twist gives something and takes something, so no two runs feel alike. */
export const TWISTS = {
  thin: { name: 'Thin walls', text: 'It hears further tonight. Decoys last twice as long.' },
  dark: { name: 'Power cut', text: 'Every light is dead. You carry three decoys.' },
  awake: { name: 'Already awake', text: 'The Echo is walking. One fuse is already in place.' },
  rust: { name: 'Rusted shut', text: 'Each locker opens only once. The elevator is halfway here.' },
  frail: { name: 'No second chance', text: 'Caught once and it is over. But the Echo sleeps, and you carry three decoys.' },
};
export function chooseTwist(runs, last, rand = Math.random, skip = []) { if (!runs) return null; const k = Object.keys(TWISTS).filter((x) => x !== last && !skip.includes(x)); return k[(rand() * k.length) | 0]; }
