// Focus: eyes shut, listening. Every real heartbeat sends out a ring that shows what it touches, through walls.
import * as THREE from 'three';
const v = new THREE.Vector3();
export class Sense {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.rings = []; this.blips = []; this.k = 0; }
  reset() { this.rings = []; this.blips = []; this.k = 0; this.canvas.style.opacity = 0; }
  static reach(fear) { return 9 + (1 - fear) * 21; }
  pulse(pos, fear) { if (this.k > 0.5) this.rings.push({ x: pos.x, z: pos.z, r: 0, max: Sense.reach(fear) }); }
  /** things: [{ id, pos, color, size, label }] */
  update(dt, on, cam, things) {
    this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 6); this.canvas.style.opacity = this.k.toFixed(2); if (this.k < 0.02) { this.rings = []; this.blips = []; return; }
    for (const r of this.rings) { const was = r.r; r.r += dt * 17; for (const t of things) { const d = Math.hypot(t.pos.x - r.x, t.pos.z - r.z); if (d >= was && d < r.r && d < r.max) this.blips = this.blips.filter((b) => b.id !== t.id).concat({ ...t, pos: { x: t.pos.x, y: t.y ?? 1.2, z: t.pos.z }, life: 1, d }); } }
    this.rings = this.rings.filter((r) => r.r < r.max); this.blips = this.blips.filter((b) => (b.life -= dt / 1.5) > 0);
    const c = this.canvas, g = this.g; if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; } const W = c.width, H = c.height; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(0,4,7,.8)'; g.fillRect(0, 0, W, H); const lids = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, W * 0.62); lids.addColorStop(0, 'rgba(0,0,0,0)'); lids.addColorStop(1, 'rgba(0,0,0,.95)'); g.fillStyle = lids; g.fillRect(0, 0, W, H);
    const at = (x, y, z) => { v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); if (v.z > -0.15) return null; v.applyMatrix4(cam.projectionMatrix); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H]; };
    for (const r of this.rings) { g.strokeStyle = `rgba(130,215,205,${(1 - r.r / r.max) * 0.8})`; g.lineWidth = 2.5; g.shadowColor = '#7fe0d4'; g.shadowBlur = 16; g.beginPath(); let pen = false; for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 2, p = at(r.x + Math.cos(a) * r.r, 0.05, r.z + Math.sin(a) * r.r); if (p) { pen ? g.lineTo(...p) : g.moveTo(...p); pen = true; } else pen = false; } g.stroke(); }
    g.shadowBlur = 0; g.textAlign = 'center'; g.font = '600 14px "Segoe UI", sans-serif';
    for (const b of this.blips) {
      let p = at(b.pos.x, b.pos.y, b.pos.z), edge = false; if (!p || p[0] < 24 || p[0] > W - 24) { v.set(b.pos.x, b.pos.y, b.pos.z).applyMatrix4(cam.matrixWorldInverse); p = [v.x < 0 ? 26 : W - 26, H / 2]; edge = true; }
      const s = Math.max(7, Math.min(70, (b.size * 260) / Math.max(1, b.d))) * (1.25 - b.life * 0.25); g.globalAlpha = Math.min(1, b.life * 1.4); g.fillStyle = b.color; g.shadowColor = b.color; g.shadowBlur = 34; g.beginPath();
      if (edge) { const k = p[0] < W / 2 ? -1 : 1; g.moveTo(p[0] + k * 14, p[1]); g.lineTo(p[0] - k * 6, p[1] - 14); g.lineTo(p[0] - k * 6, p[1] + 14); } else g.ellipse(p[0], p[1], s * 0.6, s, 0, 0, 7); g.fill();
      g.shadowBlur = 0; g.fillStyle = '#e9e4d8'; g.fillText(`${b.label} ${Math.round(b.d)} m`, Math.max(70, Math.min(W - 70, p[0])), p[1] + (edge ? 34 : s + 19)); g.globalAlpha = 1;
    }
  }
}
