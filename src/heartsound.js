// A heart as heard from inside the chest, computed sample by sample. No DOM, so `npm test` can cover it.
// [frequency Hz, level, decay s, delay s]: each valve closing rings several tissues at slightly different moments.
const LUB = [[43, 1, 0.06, 0], [61, 0.85, 0.05, 0.013], [94, 0.5, 0.034, 0.022], [143, 0.26, 0.022, 0.009], [212, 0.1, 0.014, 0.018]];
const DUB = [[56, 0.75, 0.04, 0], [87, 0.7, 0.032, 0.008], [131, 0.42, 0.022, 0.021], [196, 0.2, 0.014, 0.006], [270, 0.08, 0.01, 0.016]];
export function renderThump(kind, rate, rand = Math.random) {
  const out = new Float32Array(Math.round(rate * 0.36)), wob = () => 1 + (rand() - 0.5) * 0.07, parts = (kind === 'lub' ? LUB : DUB).map(([f, a, d, s]) => [f * wob(), a * wob(), d * wob(), s * wob()]);
  let slow = 0, muffled = 0; const k = 1 - Math.exp((-2 * Math.PI * 150) / rate), wall = 1 - Math.exp((-2 * Math.PI * 520) / rate);
  for (let i = 0; i < out.length; i++) {
    const t = i / rate; let v = 0; for (const [f, a, d, s] of parts) { const u = t - s; if (u > 0) v += a * (1 - Math.exp(-u / 0.005)) * Math.exp(-u / d) * Math.sin(2 * Math.PI * f * (u + 0.012 * Math.exp(-u / 0.03))); }
    slow += (rand() * 2 - 1 - slow) * k; v += slow * 1.6 * Math.exp(-t / 0.035) * (1 - Math.exp(-t / 0.004)); // rush of blood
    muffled += (Math.tanh(v * 1.9) - muffled) * wall; out[i] = muffled; // soft saturation adds overtones that small speakers can play
  }
  const echo = Math.round(rate * 0.019); for (let i = echo; i < out.length; i++) out[i] += out[i - echo] * 0.16; // chest wall
  let peak = 0; for (const x of out) peak = Math.max(peak, Math.abs(x)); const fade = rate * 0.03; for (let i = 0; i < out.length; i++) out[i] *= (0.95 / peak) * Math.min(1, (out.length - 1 - i) / fade); return out;
}
/** Seconds from "lub" to "dub". It shortens as the heart speeds up, but less than the pause after it does. */
export const lubDubGap = (bpm) => Math.min(0.34, Math.max(0.15, 0.413 - 0.0017 * bpm));
