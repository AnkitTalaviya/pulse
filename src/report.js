// End screen: one pulse line, numbered moments, and the same data as a table.
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, text) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; return e; };
export const clock = (t) => `${(t / 60) | 0}:${String((t | 0) % 60).padStart(2, '0')}`;
export function drawReport(box, tbody, tip, { samples, events, baseline, duration }) {
  box.replaceChildren(); tbody.replaceChildren();
  const W = 960, Ht = 300, L = 44, R = 16, T = 26, B = 30;
  const step = Math.max(1, Math.floor(samples.length / 900)), pts = samples.filter((_, i) => i % step === 0);
  const vals = pts.map((p) => p.bpm), lo = Math.floor((Math.min(baseline, ...vals) - 6) / 10) * 10, hi = Math.ceil((Math.max(baseline + 15, ...vals) + 8) / 10) * 10;
  const X = (t) => L + (t / duration) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (Ht - T - B);
  const near = (t) => pts.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a), pts[0]);
  const svg = el('svg', { viewBox: `0 0 ${W} ${Ht}`, role: 'img', 'aria-label': 'Heart rate during the run, in beats per minute' });
  const gap = hi - lo > 60 ? 20 : 10;
  for (let v = lo; v <= hi; v += gap) svg.append(el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }), el('text', { x: L - 8, y: Y(v) + 4, class: 'tick', 'text-anchor': 'end' }, v));
  const every = [15, 30, 60, 120, 300, 600].find((s) => duration / s <= 9) ?? 1200;
  for (let t = 0; t <= duration; t += every) svg.append(el('text', { x: X(t), y: Ht - 8, class: 'tick', 'text-anchor': 'middle' }, clock(t)));
  svg.append(el('line', { x1: L, x2: W - R, y1: Y(baseline), y2: Y(baseline), class: 'rest' }), el('text', { x: W - R, y: Y(baseline) + 15, class: 'tick', 'text-anchor': 'end' }, `resting ${Math.round(baseline)}`));
  if (pts.length > 1) svg.append(el('path', { class: 'pulse', d: pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)} ${Y(p.bpm).toFixed(1)}`).join('') }));
  const top = events.filter((e) => e.rise > 0 || e.major).sort((a, b) => (b.major ? 99 : b.rise) - (a.major ? 99 : a.rise)).slice(0, 9).sort((a, b) => a.t - b.t);
  const placed = [];
  top.forEach((e, i) => {
    const p = near(e.t), x = X(e.t), y0 = Y(p.bpm); let y = y0; for (let k = 1; k < 14 && placed.some((q) => Math.hypot(q.x - x, q.y - y) < 23); k++) { const o = y0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 23; if (o > T - 14 && o < Ht - B - 10) y = o; } placed.push({ x, y });
    const g = el('g'); g.append(el('circle', { cx: x, cy: y, r: 10, class: 'mark' }), el('text', { x, y: y + 4, class: 'num', 'text-anchor': 'middle' }, i + 1)); svg.append(g);
    const tr = document.createElement('tr'); for (const v of [i + 1, clock(e.t), e.label, Math.round(p.bpm), e.rise == null ? '–' : `${e.rise > 0 ? '+' : ''}${e.rise}`]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); } tbody.append(tr);
  });
  const cross = el('line', { y1: T, y2: Ht - B, class: 'cross', visibility: 'hidden' }); svg.append(cross);
  svg.addEventListener('pointermove', (ev) => {
    if (!pts.length) return; const r = svg.getBoundingClientRect(), p = near((((ev.clientX - r.left) / r.width) * W - L) / (W - L - R) * duration);
    cross.setAttribute('x1', X(p.t)); cross.setAttribute('x2', X(p.t)); cross.setAttribute('visibility', 'visible');
    const e = events.find((q) => Math.abs(q.t - p.t) < duration / 70); tip.textContent = `${clock(p.t)}  ·  ${Math.round(p.bpm)} bpm${e ? '  ·  ' + e.label : ''}`; tip.hidden = false;
    tip.style.left = `${Math.min(innerWidth - tip.offsetWidth - 12, ev.clientX + 14)}px`; tip.style.top = `${ev.clientY - 36}px`;
  });
  svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; });
  box.append(svg);
}
