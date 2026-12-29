import * as THREE from 'three';
import { paint, makeBeast, makeEcho } from './creatures.js';
export const C = 3, H = 3.1;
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

export class World {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
    this.camera = new THREE.PerspectiveCamera(74, 1, 0.05, 60); this.camera.rotation.order = 'YXZ';
    this.wall = new THREE.MeshStandardMaterial({ map: wallTex(), roughness: 0.88 }); this.wall.bumpMap = this.wall.map; this.wall.bumpScale = 2;
    this.floor = new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.42, metalness: 0.12 }); this.floor.bumpMap = this.floor.map; this.floor.bumpScale = 1.5;
    this.metal = new THREE.MeshStandardMaterial({ color: 0x39443f, roughness: 0.5, metalness: 0.65 });
    this.rust = new THREE.MeshStandardMaterial({ color: 0x4a2c1c, roughness: 0.8, metalness: 0.4 });
    this.dark = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 });
  }
  build(level) {
    this.level = level;
    this.scene?.traverse((o) => o.geometry?.dispose());
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color(0x010202); s.fog = new THREE.FogExp2(0x020404, 0.085);
    s.add(new THREE.HemisphereLight(0x46605c, 0x120c0a, 0.16));
    const add = (geo, mat, x, y, z, parent = s) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const { grid, size } = level, walls = [], m4 = new THREE.Matrix4();
    for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) if (grid[z][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => grid[z + b]?.[x + a] === 0)) walls.push([x, z]);
    const wm = new THREE.InstancedMesh(new THREE.BoxGeometry(C, H, C), this.wall, walls.length); walls.forEach(([x, z], i) => wm.setMatrixAt(i, m4.makeTranslation(x * C, H / 2, z * C))); wm.castShadow = wm.receiveShadow = true; wm.frustumCulled = false; s.add(wm);
    const span = size * C, mid = ((size - 1) * C) / 2, plane = new THREE.PlaneGeometry(span, span); for (let i = 0; i < plane.attributes.uv.count; i++) plane.attributes.uv.setXY(i, plane.attributes.uv.getX(i) * size, plane.attributes.uv.getY(i) * size);
    const fl = add(plane, this.floor, mid, 0, mid); fl.rotation.x = -Math.PI / 2; fl.castShadow = false;
    const ce = add(plane, this.wall, mid, H, mid); ce.rotation.x = Math.PI / 2; ce.castShadow = false;
    const pipe = new THREE.CylinderGeometry(0.07, 0.07, C, 8), drum = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14);
    for (const c of level.cells) {
      const h = (c.x * 7 + c.z * 13) % 10;
      if (!grid[c.z][c.x - 1] && !grid[c.z][c.x + 1]) { const p = add(pipe, this.rust, c.x * C, H - 0.2, c.z * C + 0.9); p.rotation.z = Math.PI / 2; }
      if (h === 3 && grid[c.z][c.x + 1] && grid[c.z + 1][c.x]) add(drum, this.rust, c.x * C + 1.1, 0.45, c.z * C + 1.1);
    }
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
    const glow = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xb9d6c4, emissiveIntensity: 2 }), off = new THREE.MeshStandardMaterial({ color: 0x1a1d1c });
    this.lampGlow = glow; this.lamps = level.lamps.map((l) => { const m = add(new THREE.BoxGeometry(1.1, 0.06, 0.2), l.dead ? off : glow, l.x * C, H - 0.05, l.z * C); m.castShadow = false; return { ...l, pos: m.position }; }).filter((l) => !l.dead);
    this.pool = Array.from({ length: 4 }, () => { const p = new THREE.PointLight(0xb4d6c6, 0, 8, 1.8); s.add(p); return p; });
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
    const spot = Math.round(p.x / 0.6) + ',' + Math.round(p.z / 0.6); if (this.trodden.has(spot)) return; this.trodden.add(spot); // one clear trail, not a smear
    const side = this.printed % 2 ? 0.12 : -0.12, m = new THREE.Matrix4().makeRotationY(angle); m.setPosition(p.x + Math.cos(angle) * side, 0.012, p.z - Math.sin(angle) * side);
    this.prints.setMatrixAt(this.printed++ % 1500, m); this.prints.count = Math.min(1500, this.printed); this.prints.instanceMatrix.needsUpdate = true;
  }
  light(p, level, alarm = 0) {
    const near = this.lamps.map((l) => [l.pos.distanceToSquared(p), l]).sort((a, b) => a[0] - b[0]);
    this.pool.forEach((l, i) => { const n = near[i]; l.intensity = n ? 5 * level : 0; if (n) l.position.set(n[1].pos.x, H - 0.4, n[1].pos.z); });
    this.lampGlow.emissiveIntensity = 2.4 * level; this.lampGlow.emissive.setHex(alarm ? 0xff2412 : 0xb9d6c4); for (const l of this.pool) l.color.setHex(alarm ? 0xff3a22 : 0xb4d6c6);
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
