// Focus: eyes shut, listening. Every real heartbeat sends out a ring that shows what it touches, through walls.
import * as THREE from '../vendor/three/three.slim.js';
const v = new THREE.Vector3();
export class Sense {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.rings = []; this.blips = []; this.k = 0; }
  reset() { this.rings = []; this.blips = []; this.k = 0; this.canvas.hidden = true; }
  static reach(fear) { return 9 + (1 - fear) * 21; }
  pulse(pos, fear) { if (this.k > 0.5) this.rings.push({ x: pos.x, z: pos.z, r: 0, max: Sense.reach(fear) }); }
  /** Draw one of everything, too faint to see. The browser prepares it now instead of in the middle of a run. A new marker (life 1) is solid, an old one see-through: to the browser those are two different things. */
  warm(cam, r, life) { const blip = (x, z) => ({ pos: { x, y: 1, z }, color: '#e5533d', size: 1, label: 'Listener', life, d: 5 }), p = cam.position; this.rings = [{ x: p.x, z: p.z, r, max: 20 }]; this.blips = [blip(p.x + 3, p.z), blip(p.x - 3, p.z), blip(p.x, p.z + 3), blip(p.x, p.z - 3)]; this.canvas.hidden = false; this.canvas.style.opacity = 0.01; this.#draw(cam); }
  /** things: [{ id, pos, color, size, label }] */
  update(dt, on, cam, things) {
    if (!on && !this.k) return; this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 6); if (!on && this.k < 0.02) return this.reset(); this.canvas.hidden = false; this.canvas.style.opacity = this.k.toFixed(2);
    for (const r of this.rings) { const was = r.r; r.r += dt * 17; for (const t of things) { const d = Math.hypot(t.pos.x - r.x, t.pos.z - r.z); if (d >= was && d < r.r && d < r.max) this.blips = this.blips.filter((b) => b.id !== t.id).concat({ ...t, pos: { x: t.pos.x, y: t.y ?? 1.2, z: t.pos.z }, life: 1, d }); } }
    this.rings = this.rings.filter((r) => r.r < r.max); this.blips = this.blips.filter((b) => (b.life -= dt / 1.5) > 0); this.#draw(cam);
  }
  #draw(cam) {
    const c = this.canvas, g = this.g; if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; } const W = c.width, H = c.height; g.clearRect(0, 0, W, H); // the darkness behind is in style.css
    const at = (x, y, z) => { v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); if (v.z > -0.15) return null; v.applyMatrix4(cam.projectionMatrix); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H]; };
    for (const r of this.rings) { g.beginPath(); let pen = false; for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 2, p = at(r.x + Math.cos(a) * r.r, 0.05, r.z + Math.sin(a) * r.r); if (p) { pen ? g.lineTo(...p) : g.moveTo(...p); pen = true; } else pen = false; }
      for (const [width, k] of [[34, 0.03], [22, 0.045], [11, 0.06], [2.5, 1]]) { g.lineWidth = width; g.strokeStyle = `rgba(130,215,205,${(1 - r.r / r.max) * 0.8 * k})`; g.stroke(); } } // wide, faint strokes glow like a blur and cost far less
    g.textAlign = 'center'; g.font = '600 14px "Segoe UI", sans-serif';
    for (const b of this.blips) {
      let p = at(b.pos.x, b.pos.y, b.pos.z), edge = false; if (!p || p[0] < 24 || p[0] > W - 24) { v.set(b.pos.x, b.pos.y, b.pos.z).applyMatrix4(cam.matrixWorldInverse); p = [v.x < 0 ? 26 : W - 26, H / 2]; edge = true; }
      const s = Math.max(7, Math.min(70, (b.size * 260) / Math.max(1, b.d))) * (1.25 - b.life * 0.25); g.globalAlpha = Math.min(1, b.life * 1.4); const w = edge ? 10 : s * 0.6, h = edge ? 10 : s, haze = g.createRadialGradient(0, 0, 0, 0, 0, 1), k = 1 - Math.exp((-w * h) / 578); for (const [at, a] of [[0, 1], [w, 0.5], [w + 17, 0.16], [w + 26, 0.05], [w + 34, 0]]) haze.addColorStop(at / (w + 34), b.color + Math.round(a * k * 255).toString(16).padStart(2, '0'));
      g.save(); g.translate(p[0], p[1]); g.scale(w + 34, h + 34); g.fillStyle = haze; g.fillRect(-1, -1, 2, 2); g.restore(); g.fillStyle = b.color; g.beginPath();
      if (edge) { const k = p[0] < W / 2 ? -1 : 1; g.moveTo(p[0] + k * 14, p[1]); g.lineTo(p[0] - k * 6, p[1] - 14); g.lineTo(p[0] - k * 6, p[1] + 14); } else g.ellipse(p[0], p[1], s * 0.6, s, 0, 0, 7); g.fill();
      g.fillStyle = '#e9e4d8'; g.fillText(`${b.label} ${Math.round(b.d)} m`, Math.max(70, Math.min(W - 70, p[0])), p[1] + (edge ? 34 : s + 19)); g.globalAlpha = 1;
    }
  }
}
