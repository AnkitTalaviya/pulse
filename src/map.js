// The player's own map: only what they have seen. It never shows the creature.
import { key } from './logic.js';
export function drawMap(canvas, { level, seen, visited, pos, yaw, fuses, lockers, jars, powered, C, gates = [] }) {
  const px = canvas.width, s = px / level.size, g = canvas.getContext('2d'); g.clearRect(0, 0, px, px);
  for (const c of level.cells) { const k = key(c); if (!seen.has(k)) continue; g.fillStyle = visited.has(k) ? '#a9a294' : '#4a463f'; g.fillRect(c.x * s, c.z * s, s + 0.5, s + 0.5); }
  for (const l of lockers) if (seen.has(key(l))) { g.fillStyle = '#16201d'; const w = l.dx ? 0.28 : 0.6, h = l.dx ? 0.6 : 0.28; g.fillRect((l.x + 0.5 + l.dx * 0.34 - w / 2) * s, (l.z + 0.5 + l.dz * 0.34 - h / 2) * s, w * s, h * s); }
  for (const w of gates) if (seen.has(key({ x: w.x + w.dx, z: w.z + w.dz })) || seen.has(key({ x: w.x - w.dx, z: w.z - w.dz }))) { g.fillStyle = w.open ? '#d98a7d' : '#7d2a24'; g.fillRect((w.x + 0.12) * s, (w.z + 0.12) * s, s * 0.76, s * 0.76); }
  for (const j of jars) if (!j.taken && seen.has(key(j))) { g.fillStyle = '#4fd6b0'; g.fillRect((j.x + 0.28) * s, (j.z + 0.28) * s, s * 0.44, s * 0.44); }
  for (const f of fuses) if (!f.taken && seen.has(key(f))) { g.fillStyle = '#ff8a2c'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc((f.x + 0.5) * s, (f.z + 0.5) * s, s * 0.42, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = powered ? '#35d873' : '#fff'; g.fillRect((level.start.x + 0.1) * s, (level.start.z + 0.1) * s, s * 0.8, s * 0.8); g.fillStyle = '#000'; g.font = `700 ${s * 0.8}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('E', (level.start.x + 0.5) * s, (level.start.z + 0.55) * s);
  g.save(); g.translate((pos.x / C + 0.5) * s, (pos.z / C + 0.5) * s); g.rotate(-yaw); g.fillStyle = '#e5533d'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -s * 0.85); g.lineTo(s * 0.55, s * 0.6); g.lineTo(0, s * 0.3); g.lineTo(-s * 0.55, s * 0.6); g.closePath(); g.stroke(); g.fill(); g.restore();
}
