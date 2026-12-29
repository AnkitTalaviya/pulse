import * as THREE from 'three';
import { paint, makeBeast, makeEcho } from './creatures.js';
export const C = 3, H = 3.1;
export const WATER = 0.24;
export const at = (c, y = 0) => new THREE.Vector3(c.x * C, y, c.z * C);

function grime(g, s, base, spots) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 9000; i++) { const v = (Math.random() * 60) | 0; g.fillStyle = `rgba(${v},${v},${v},.16)`; g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  for (let i = 0; i < spots; i++) { const x = Math.random() * s, y = Math.random() * s, r = 20 + Math.random() * 90, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(18,12,8,.42)'); d.addColorStop(1, 'rgba(18,12,8,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); }
}
const wallTex = () => paint(512, (g, s) => {
  grime(g, s, '#77796f', 12);
  g.fillStyle = 'rgba(28,48,44,.6)'; g.fillRect(0, s * 0.55, s, s * 0.45);
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo((i * s) / 8, s * 0.55); g.lineTo((i * s) / 8, s); g.stroke(); }
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, s * (0.55 + i * 0.1125)); g.lineTo(s, s * (0.55 + i * 0.1125)); g.stroke(); }
  for (let i = 0; i < 14; i++) { const x = Math.random() * s, l = 60 + Math.random() * 280; const d = g.createLinearGradient(0, 0, 0, l); d.addColorStop(0, 'rgba(38,20,10,.55)'); d.addColorStop(1, 'rgba(38,20,10,0)'); g.fillStyle = d; g.fillRect(x, 0, 2 + Math.random() * 9, l); }
});
const floorTex = () => paint(512, (g, s) => { grime(g, s, '#55564f', 16); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 4; for (let i = 0; i <= 2; i++) { g.strokeRect(0, 0, (i * s) / 2, s); g.strokeRect(0, 0, s, (i * s) / 2); } });

const scratches = (g, s, n, color, w) => { g.strokeStyle = color; g.lineWidth = w; for (let i = 0; i < n; i++) { let x = Math.random() * s, y = Math.random() * s, a = Math.random() * 7; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { a += Math.random() - 0.5; g.lineTo((x += Math.cos(a) * 13), (y += Math.sin(a) * 13)); } g.stroke(); } };
const floodTex = () => paint(512, (g, s) => { grime(g, s, '#58655c', 22); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 5; for (let r = 0; r < 8; r++) { g.beginPath(); g.moveTo(0, (r * s) / 8); g.lineTo(s, (r * s) / 8); for (let i = 0; i < 4; i++) { const x = ((i + (r % 2) / 2) * s) / 4; g.moveTo(x, (r * s) / 8); g.lineTo(x, ((r + 1) * s) / 8); } g.stroke(); } const d = g.createLinearGradient(0, s * 0.45, 0, s); d.addColorStop(0, 'rgba(12,40,26,0)'); d.addColorStop(1, 'rgba(8,34,22,.85)'); g.fillStyle = d; g.fillRect(0, s * 0.45, s, s); });
const fleshTex = () => paint(512, (g, s) => { g.fillStyle = '#5b2722'; g.fillRect(0, 0, s, s); for (let i = 0; i < 420; i++) { const x = Math.random() * s, y = Math.random() * s, r = 10 + Math.random() * 46, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, Math.random() < 0.5 ? 'rgba(150,74,62,.32)' : 'rgba(30,6,8,.42)'); d.addColorStop(1, 'rgba(60,20,18,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); } scratches(g, s, 44, 'rgba(28,4,8,.75)', 5); scratches(g, s, 60, 'rgba(176,96,80,.3)', 2); });
const veinTex = () => paint(512, (g, s) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); g.shadowColor = '#ff3a1a'; g.shadowBlur = 9; scratches(g, s, 20, 'rgba(190,40,24,.4)', 3); scratches(g, s, 46, 'rgba(210,70,44,.5)', 1.1); });
const plateTex = () => paint(512, (g, s) => { grime(g, s, '#5d5348', 14); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 6; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.strokeRect((i * s) / 2, (j * s) / 2, s / 2, s / 2); g.fillStyle = 'rgba(10,8,6,.8)'; for (let k = 0; k < 6; k++) for (const e of [18, s / 2 - 18]) { g.beginPath(); g.arc((i * s) / 2 + 20 + k * 43, (j * s) / 2 + e, 5, 0, 7); g.fill(); } } for (let i = 0; i < 26; i++) { const x = Math.random() * s, y = Math.random() * s, l = 50 + Math.random() * 180, d = g.createLinearGradient(0, y, 0, y + l); d.addColorStop(0, 'rgba(122,54,18,.6)'); d.addColorStop(1, 'rgba(90,36,12,0)'); g.fillStyle = d; g.fillRect(x, y, 4 + Math.random() * 16, l); } });
const rippleTex = () => paint(256, (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { const x = Math.random() * s, y = Math.random() * s, r = 6 + Math.random() * 26, v = Math.random() < 0.5 ? 255 : 0; for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { const d = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); d.addColorStop(0, `rgba(${v},${v},${v},.2)`); d.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = d; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } });
/** How each floor looks. lamp: ceiling light, fog: colour and thickness, sky: faint fill from above and below. */
const LOOKS = {
  ward: { wall: wallTex, floor: floorTex, lamp: 0xb4d6c6, fog: [0x020404, 0.085], sky: [0x46605c, 0x120c0a, 0.16] },
  flood: { wall: floodTex, floor: floodTex, lamp: 0x7fd6c0, fog: [0x010706, 0.1], sky: [0x2c6a60, 0x06201c, 0.24], water: true },
  nest: { wall: fleshTex, floor: fleshTex, veins: true, lamp: 0xff8a66, fog: [0x080202, 0.09], sky: [0x7a3428, 0x240806, 0.2], wet: 0.34 },
  engine: { wall: plateTex, floor: plateTex, lamp: 0xffb05a, fog: [0x040302, 0.075], sky: [0x5c4a34, 0x140a04, 0.12], wet: 0.62 },
};

export class World {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
    this.camera = new THREE.PerspectiveCamera(74, 1, 0.05, 60); this.camera.rotation.order = 'YXZ';
    this.skins = {};
    this.metal = new THREE.MeshStandardMaterial({ color: 0x39443f, roughness: 0.5, metalness: 0.65 });
    this.rust = new THREE.MeshStandardMaterial({ color: 0x4a2c1c, roughness: 0.8, metalness: 0.4 });
    this.dark = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 });
  }
  /** Textures are painted once per floor, the first time it is needed. */
  skin(name) {
    if (this.skins[name]) return this.skins[name]; const L = LOOKS[name], w = L.wall(), f = L.floor === L.wall ? w : L.floor();
    const wall = new THREE.MeshStandardMaterial({ map: w, bumpMap: w, bumpScale: name === 'nest' ? 7 : 2, roughness: L.wet ?? 0.88 }), floor = new THREE.MeshStandardMaterial({ map: f, bumpMap: f, bumpScale: 1.5, roughness: L.wet ?? 0.42, metalness: 0.12 });
    if (L.veins) { const v = veinTex(); for (const m of [wall, floor]) { m.emissiveMap = v; m.emissive = new THREE.Color(0xff3a22); m.emissiveIntensity = 0.1; } }
    return (this.skins[name] = { wall, floor });
  }
  build(level, look = 'ward') {
    this.level = level; const L = (this.look = LOOKS[look]); Object.assign(this, this.skin(look)); this.props = []; this.clock = 0;
    this.scene?.traverse((o) => o.geometry?.dispose());
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color(0x010202); s.fog = new THREE.FogExp2(...L.fog);
    s.add(new THREE.HemisphereLight(...L.sky));
    const add = (geo, mat, x, y, z, parent = s) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const { grid, size } = level, walls = [], m4 = new THREE.Matrix4(), living = new Set((level.gates ?? []).map((q) => q.x + ',' + q.z)), hollow = (x, z) => grid[z]?.[x] === 0 || living.has(x + ',' + z);
    for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) if (!hollow(x, z) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => hollow(x + a, z + b))) walls.push([x, z]);
    const wm = new THREE.InstancedMesh(new THREE.BoxGeometry(C, H, C), this.wall, walls.length); walls.forEach(([x, z], i) => wm.setMatrixAt(i, m4.makeTranslation(x * C, H / 2, z * C))); wm.castShadow = wm.receiveShadow = true; wm.frustumCulled = false; s.add(wm);
    const span = size * C, mid = ((size - 1) * C) / 2, plane = new THREE.PlaneGeometry(span, span); for (let i = 0; i < plane.attributes.uv.count; i++) plane.attributes.uv.setXY(i, plane.attributes.uv.getX(i) * size, plane.attributes.uv.getY(i) * size);
    const fl = add(plane, this.floor, mid, 0, mid); fl.rotation.x = -Math.PI / 2; fl.castShadow = false;
    const ce = add(plane, this.wall, mid, H, mid); ce.rotation.x = Math.PI / 2; ce.castShadow = false;
    const pipe = new THREE.CylinderGeometry(0.07, 0.07, C, 8), drum = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14);
    for (const c of level.cells) {
      const h = (c.x * 7 + c.z * 13) % 10;
      if (!grid[c.z][c.x - 1] && !grid[c.z][c.x + 1]) { const p = add(pipe, this.rust, c.x * C, H - 0.2, c.z * C + 0.9); p.rotation.z = Math.PI / 2; }
      if ((h === 3 || (look !== 'ward' && h < 4)) && !hollow(c.x + 1, c.z) && !hollow(c.x, c.z + 1)) this.#prop(look, add, drum, c.x * C + 1.1, c.z * C + 1.1, h);
    }
    if (L.water) {
      const bump = (this.bump ??= rippleTex()); bump.repeat.set(size * 1.3, size * 1.3); const wg = new THREE.PlaneGeometry(span, span);
      const wt = add(wg, new THREE.MeshStandardMaterial({ color: 0x0e3a33, roughness: 0.12, metalness: 0.25, bumpMap: bump, bumpScale: 9, transparent: true, opacity: 0.8 }), mid, WATER, mid); wt.rotation.x = -Math.PI / 2; wt.castShadow = false;
    }
    const ring = new THREE.RingGeometry(0.975, 1, 48); ring.rotateX(-Math.PI / 2); this.rings = Array.from({ length: L.water ? 24 : 0 }, () => { const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0xa8e6d8, transparent: true, opacity: 0, depthWrite: false })); m.position.y = WATER + 0.015; m.visible = false; m.life = 0; s.add(m); return m; }); this.nextRing = 0;
    const stalk = new THREE.CylinderGeometry(0.1, 0.27, H, 9, 14); { const p = stalk.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), n = 1 + 0.16 * Math.sin(y * 9) + 0.1 * Math.sin(y * 21 + p.getX(i) * 14); p.setXYZ(i, p.getX(i) * n + Math.sin(y * 2.3) * 0.1, y, p.getZ(i) * n + Math.cos(y * 2.9) * 0.08); } stalk.computeVertexNormals(); }
    const meat = new THREE.MeshStandardMaterial({ map: this.wall.map, bumpMap: this.wall.map, bumpScale: 6, color: 0x9a5a50, roughness: 0.3, emissive: 0x7a1408, emissiveIntensity: 0.1 }); this.gates = (level.gates ?? []).map((q) => { // tendrils from floor and ceiling, laced together, that draw back
      const g = new THREE.Group(); g.position.set(q.x * C, 0, q.z * C); if (q.dx) g.rotation.y = Math.PI / 2; s.add(g);
      const stalks = Array.from({ length: 11 }, (_, i) => { const m = add(stalk, meat, -1.4 + i * 0.28, H / 2, ((i * 5) % 3 - 1) * 0.16, g); m.up_ = i % 2; m.rotation.set(m.up_ ? Math.PI : 0, i * 1.7, 0); m.n = i; return m; }), light = new THREE.PointLight(0xff4a30, 0.8, 4); light.position.y = 1.5; g.add(light);
      return Object.assign(q, { open: false, k: 0, stalks, meat, light, pos: g.position });
    });
    this.lockers = level.lockers.map((l) => {
      const g = new THREE.Group(); g.position.set(l.x * C + l.dx * 1.18, 0, l.z * C + l.dz * 1.18); g.rotation.y = Math.atan2(-l.dx, -l.dz); s.add(g);
      add(new THREE.BoxGeometry(0.85, 2.05, 0.6), this.metal, 0, 1.03, 0, g);
      for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.5, 0.025, 0.02), this.dark, 0, 1.55 + i * 0.07, 0.305, g);
      add(new THREE.BoxGeometry(0.04, 0.18, 0.05), this.dark, 0.32, 1.05, 0.31, g);
      return { ...l, group: g, pos: g.position };
    });
    this.fuses = level.fuses.map((f) => {
      const g = new THREE.Group(); g.position.copy(at(f, 0)); s.add(g);
      add(new THREE.CylinderGeometry(0.28, 0.36, 0.85, 8), this.metal, 0, 0.42, 0, g);
      const core = add(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 12), new THREE.MeshStandardMaterial({ color: 0x331100, emissive: 0xff7a1c, emissiveIntensity: 3 }), 0, 1.05, 0, g); core.castShadow = false;
      const light = new THREE.PointLight(0xff7a2a, 2.2, 5); light.position.y = 1.2; g.add(light);
      return { ...f, group: g, core, light, taken: false, pos: g.position };
    });
    const e = (this.exit = new THREE.Group()); e.position.set(C, 0, C - 1.47); s.add(e);
    add(new THREE.BoxGeometry(1.7, 2.45, 0.12), this.metal, 0, 1.22, 0, e); add(new THREE.BoxGeometry(0.03, 2.4, 0.14), this.dark, 0, 1.2, 0, e);
    this.exitLamp = add(new THREE.BoxGeometry(0.7, 0.14, 0.12), new THREE.MeshStandardMaterial({ emissive: 0xff1a10, emissiveIntensity: 2 }), 0, 2.65, 0.05, e);
    this.exitLight = new THREE.PointLight(0xff2a18, 2, 6); this.exitLight.position.set(0, 2.4, 0.7); e.add(this.exitLight);
    const glow = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: L.lamp, emissiveIntensity: 2 }), off = new THREE.MeshStandardMaterial({ color: 0x1a1d1c });
    this.lampGlow = glow; this.lamps = level.lamps.map((l) => { const m = add(new THREE.BoxGeometry(1.1, 0.06, 0.2), l.dead ? off : glow, l.x * C, H - 0.05, l.z * C); m.castShadow = false; return { ...l, pos: m.position }; }).filter((l) => !l.dead);
    this.pool = Array.from({ length: 4 }, () => { const p = new THREE.PointLight(L.lamp, 0, 8, 1.8); s.add(p); return p; });
    this.peek = new THREE.PointLight(0x9fc4b4, 0, 9, 1.6); s.add(this.peek);
    const t = (this.torch = new THREE.SpotLight(0xffeccb, 42, 24, 0.46, 0.55, 1.5)); t.castShadow = true; t.shadow.mapSize.set(1024, 1024); t.shadow.camera.near = 0.2; t.shadow.bias = -0.002; s.add(t, t.target);
    const shoe = paint(64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 20, 11, 17, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 51, 8, 10, 0, 0, 7); g.fill(); });
    const flat = new THREE.PlaneGeometry(0.24, 0.36); flat.rotateX(-Math.PI / 2);
    this.prints = new THREE.InstancedMesh(flat, new THREE.MeshStandardMaterial({ color: 0x4a0d07, roughness: 0.35, map: shoe, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 1500); this.prints.count = 0; this.prints.frustumCulled = false; this.printed = 0; this.trodden = new Set(); s.add(this.prints);
    this.beast = makeBeast(); s.add(this.beast.group);
    this.echo = makeEcho(); this.echo.group.visible = false; s.add(this.echo.group);
    this.jars = Array.from({ length: 4 }, () => { const j = makeJar(this.metal); j.group.visible = false; s.add(j.group); return j; });
    this.figure = makeBeast(); this.figure.group.visible = false; s.add(this.figure.group);
  }
  /** Leave a footprint pointing the way the player walked. */
  footprint(p, angle) {
    if (this.look.water) return this.ripple(p, 1);
    const spot = Math.round(p.x / 0.6) + ',' + Math.round(p.z / 0.6); if (this.trodden.has(spot)) return; this.trodden.add(spot); // one clear trail, not a smear
    const side = this.printed % 2 ? 0.12 : -0.12, m = new THREE.Matrix4().makeRotationY(angle); m.setPosition(p.x + Math.cos(angle) * side, 0.012, p.z - Math.sin(angle) * side);
    this.prints.setMatrixAt(this.printed++ % 1500, m); this.prints.count = Math.min(1500, this.printed); this.prints.instanceMatrix.needsUpdate = true;
  }
  ripple(p, k) { if (!this.rings.length) return; const m = this.rings[this.nextRing++ % this.rings.length]; m.position.x = p.x; m.position.z = p.z; m.life = 1; m.k = k; m.visible = true; }
  #prop(look, add, drum, x, z, h) {
    if (look === 'nest') { const mat = new THREE.MeshStandardMaterial({ color: 0x6d2a20, emissive: 0xff4a22, emissiveIntensity: 0.2, roughness: 0.25 }); for (let i = 0; i < 6; i++) { const r = 0.12 + ((i * 7 + h) % 5) * 0.045, m = add(new THREE.SphereGeometry(r, 14, 12), mat, x - 0.25 + (i % 3) * 0.24, r * 1.1, z - 0.15 + ((i / 3) | 0) * 0.27); m.scale.y = 1.35; } this.props.push((t, beat) => (mat.emissiveIntensity = 0.12 + beat * 0.75)); return; } // eggs
    if (look === 'engine') { add(new THREE.CylinderGeometry(0.27, 0.32, 1.1, 14), this.metal, x, 0.55, z); const rod = add(new THREE.CylinderGeometry(0.11, 0.11, 1.5, 12), this.rust, x, 1.5, z), head = add(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 14), this.metal, x, 2.3, z); this.props.push((t, beat) => { rod.position.y = 1.3 + beat * 0.35; head.position.y = 2.1 + beat * 0.35; }); return; } // pistons driven by your heart
    const d = add(drum, this.rust, x, 0.45, z); if (look === 'flood') { d.rotation.z = 1.35; this.props.push((t) => { d.position.y = 0.26 + Math.sin(t * 0.9 + h) * 0.04; d.rotation.x = Math.sin(t * 0.6 + h) * 0.12; }); }
  }
  /** Everything on a floor that moves by itself or with the player's heart. */
  live(dt, beat) {
    this.clock += dt; for (const f of this.props) f(this.clock, beat); if (this.look.water) this.bump.offset.set(this.clock * 0.012, this.clock * 0.008); if (this.look.veins) this.wall.emissiveIntensity = this.floor.emissiveIntensity = 0.05 + beat * 0.42;
    for (const m of this.rings) if (m.visible) { m.life -= dt / 1.7; if (m.life <= 0) m.visible = false; else { m.scale.setScalar(0.25 + (1 - m.life) * 1.9 * m.k); m.material.opacity = m.life * m.life * 0.22; } }
    for (const q of this.gates) { q.k = Math.min(1, Math.max(0, q.k + (q.open ? dt : -dt) / 0.7)); const e = q.k * q.k * (3 - 2 * q.k); for (const m of q.stalks) { m.position.y = H / 2 + (m.up_ ? 1 : -1) * e * H * 0.93; m.rotation.z = Math.sin(this.clock * 0.8 + m.n * 2) * 0.05; m.scale.x = m.scale.z = 1 + beat * 0.12; } q.meat.emissiveIntensity = 0.12 + beat * 0.5; q.light.intensity = 0.5 + beat * 0.9 + e; }
  }
  light(p, level, alarm = 0) {
    const near = this.lamps.map((l) => [l.pos.distanceToSquared(p), l]).sort((a, b) => a[0] - b[0]);
    this.pool.forEach((l, i) => { const n = near[i]; l.intensity = n ? 5 * level : 0; if (n) l.position.set(n[1].pos.x, H - 0.4, n[1].pos.z); });
    this.lampGlow.emissiveIntensity = 2.4 * level; this.lampGlow.emissive.setHex(alarm ? 0xff2412 : this.look.lamp); for (const l of this.pool) l.color.setHex(alarm ? 0xff3a22 : this.look.lamp);
  }
}

/** A heart in a jar: drop it and the Listener comes to it instead of you. */
function makeJar(metal) {
  const group = new THREE.Group(), add = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; group.add(o); return o; };
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 16), metal, 0.02); add(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 16), metal, 0.36);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.32, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x9fd8c8, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false }), 0.19);
  const heart = add(new THREE.SphereGeometry(0.065, 16, 12), new THREE.MeshStandardMaterial({ color: 0x5a0a0a, emissive: 0xa01208, emissiveIntensity: 1, roughness: 0.3 }), 0.19); heart.scale.set(0.9, 1.25, 0.9);
  const light = new THREE.PointLight(0x55d8b0, 0.9, 3.5); light.position.y = 0.45; group.add(light);
  return { group, heart, light };
}
