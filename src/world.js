import * as THREE from 'three';
export const C = 3, H = 3.1;
export const at = (c, y = 0) => new THREE.Vector3(c.x * C, y, c.z * C);

function paint(size, fn) { const c = document.createElement('canvas'); c.width = c.height = size; fn(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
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
    this.figure = makeBeast(); this.figure.group.visible = false; s.add(this.figure.group);
  }
  /** Leave a footprint pointing the way the player walked. */
  footprint(p, angle) {
    const spot = Math.round(p.x / 0.6) + ',' + Math.round(p.z / 0.6); if (this.trodden.has(spot)) return; this.trodden.add(spot); // one clear trail, not a smear
    const side = this.printed % 2 ? 0.12 : -0.12, m = new THREE.Matrix4().makeRotationY(angle); m.setPosition(p.x + Math.cos(angle) * side, 0.012, p.z - Math.sin(angle) * side);
    this.prints.setMatrixAt(this.printed++ % 1500, m); this.prints.count = Math.min(1500, this.printed); this.prints.instanceMatrix.needsUpdate = true;
  }
  light(p, level) {
    const near = this.lamps.map((l) => [l.pos.distanceToSquared(p), l]).sort((a, b) => a[0] - b[0]);
    this.pool.forEach((l, i) => { const n = near[i]; l.intensity = n ? 5 * level : 0; if (n) l.position.set(n[1].pos.x, H - 0.4, n[1].pos.z); });
    this.lampGlow.emissiveIntensity = 2.4 * level;
  }
}

/** Tall, eyeless and all limbs. */
function makeBeast() {
  const tex = paint(256, (g, s) => { g.fillStyle = '#8a7d74'; g.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { const v = Math.random(); g.fillStyle = v < 0.6 ? 'rgba(20,10,10,.2)' : 'rgba(190,170,150,.1)'; g.beginPath(); g.ellipse(Math.random() * s, Math.random() * s, 2 + Math.random() * 16, 1 + Math.random() * 5, Math.random() * 3, 0, 7); g.fill(); } g.strokeStyle = 'rgba(45,8,12,.5)'; for (let i = 0; i < 26; i++) { let x = Math.random() * s, y = Math.random() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo((x += Math.random() * 22 - 11), (y += Math.random() * 20)); g.stroke(); } });
  const skin = new THREE.MeshStandardMaterial({ color: 0x413733, map: tex, bumpMap: tex, bumpScale: 5, roughness: 0.42 }), gum = new THREE.MeshStandardMaterial({ color: 0x2a0808, roughness: 0.2 }), hole = new THREE.MeshBasicMaterial({ color: 0x000000 }), bone = new THREE.MeshStandardMaterial({ color: 0x8f8267, roughness: 0.45 });
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const mesh = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  // Lathe profile from the joint (y = 0) down, so bones, knuckles and wasted muscle show.
  const turned = (rows) => new THREE.LatheGeometry(new THREE.SplineCurve(rows.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(28), 14);
  const lumpy = (g, amount) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + amount * (Math.sin(x * 31 + y * 17) * Math.cos(z * 27 - y * 23)); p.setXYZ(i, x * n, y, z * n); } g.computeVertexNormals(); return g; };
  const torso = new THREE.Group(); torso.position.y = 1.22; torso.rotation.x = 0.5; body.add(torso);
  mesh(lumpy(turned([[0.001, -0.12], [0.13, -0.06], [0.12, 0.06], [0.075, 0.2], [0.13, 0.36], [0.185, 0.54], [0.18, 0.7], [0.09, 0.82], [0.045, 0.88]]), 0.07), skin, 0, 0, 0, torso).scale.set(1.2, 1, 0.78);
  for (let i = 0; i < 7; i++) { const r = mesh(new THREE.TorusGeometry(0.168 - i * 0.013, 0.013, 6, 24, Math.PI * 1.7), skin, 0, 0.66 - i * 0.056, 0, torso); r.rotation.set(Math.PI / 2 + 0.22, 0, -Math.PI * 0.35); r.scale.set(1.2, 0.86, 1); }
  for (let i = 0; i < 9; i++) mesh(new THREE.ConeGeometry(0.022, 0.09, 6), skin, 0, 0.08 + i * 0.09, -0.1 - Math.sin((i / 9) * 3.1) * 0.045, torso).rotation.x = -1.9;
  const neck = new THREE.Group(); neck.position.set(0, 0.84, 0.02); neck.rotation.x = 0.35; torso.add(neck); mesh(turned([[0.075, -0.05], [0.042, 0.08], [0.04, 0.22], [0.06, 0.32]]), skin, 0, 0, 0, neck);
  for (const s of [-1, 1]) { const t = mesh(new THREE.CylinderGeometry(0.009, 0.014, 0.34, 6), skin, s * 0.038, 0.13, 0.034, neck); t.rotation.z = s * 0.1; }
  const head = new THREE.Group(); head.position.set(0, 0.38, 0.05); neck.add(head);
  mesh(lumpy(new THREE.SphereGeometry(0.15, 40, 30), 0.045), skin, 0, 0.04, -0.03, head).scale.set(0.84, 1.3, 1.12);
  for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(0.036, 14, 10), gum, s * 0.055, 0.085, 0.1, head).scale.set(1.1, 0.65, 0.45); // skin grown over where eyes would be
    const ear = new THREE.Group(); ear.position.set(s * 0.12, 0.05, -0.05); ear.rotation.y = s * 0.35; ear.scale.setScalar(0.72); head.add(ear); mesh(lumpy(new THREE.SphereGeometry(0.085, 18, 14), 0.12), skin, s * 0.03, 0.01, 0, ear).scale.set(0.45, 1.25, 0.95); mesh(new THREE.SphereGeometry(0.05, 14, 10), hole, s * 0.052, 0.01, 0.02, ear).scale.set(0.4, 1.3, 0.9); }
  // A jaw that hangs far too low, with uneven teeth.
  mesh(new THREE.SphereGeometry(0.1, 24, 18), gum, 0, -0.13, 0.06, head).scale.set(0.86, 1.65, 0.78); mesh(new THREE.SphereGeometry(0.09, 24, 18), hole, 0, -0.13, 0.082, head).scale.set(0.76, 1.6, 0.76);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, k = Math.sin(a) > 0 ? 1 : -1, len = 0.028 + ((i * 7) % 5) * 0.008; const t = mesh(new THREE.ConeGeometry(0.0062, len, 5), bone, Math.cos(a) * 0.067, -0.13 + Math.sin(a) * 0.137 - k * len * 0.4, 0.118 - Math.abs(Math.cos(a)) * 0.018, head); t.rotation.z = k > 0 ? Math.PI : 0; t.rotation.x = k * 0.12; }
  const limb = (x, y, up, low, r, parent) => { const a = new THREE.Group(); a.position.set(x, y, 0); parent.add(a); mesh(new THREE.SphereGeometry(r * 1.35, 12, 10), skin, 0, 0, 0, a); mesh(turned([[r * 0.9, 0], [r * 1.2, -up * 0.25], [r * 0.6, -up * 0.75], [r * 0.95, -up]]), skin, 0, 0, 0, a); const b = new THREE.Group(); b.position.y = -up; a.add(b); mesh(new THREE.SphereGeometry(r * 1.05, 12, 10), skin, 0, 0, 0, b); mesh(turned([[r * 0.9, 0], [r * 0.95, -low * 0.22], [r * 0.45, -low * 0.8], [r * 0.6, -low]]), skin, 0, 0, 0, b); return { a, b, low }; };
  const arms = [-1, 1].map((s) => { const l = limb(s * 0.2, 0.72, 0.66, 0.74, 0.04, torso); l.a.rotation.z = s * 0.16; mesh(new THREE.SphereGeometry(0.038, 10, 8), skin, 0, -l.low - 0.03, 0, l.b).scale.set(1.1, 1.5, 0.6);
    for (let i = 0; i < 4; i++) { const f = new THREE.Group(); f.position.set((i - 1.5) * 0.021, -l.low - 0.07, 0); f.rotation.set(-0.12 - i * 0.05, 0, (i - 1.5) * 0.13); l.b.add(f); mesh(new THREE.CylinderGeometry(0.009, 0.007, 0.14, 6), skin, 0, -0.07, 0, f); const tip = mesh(new THREE.ConeGeometry(0.008, 0.17, 6), bone, 0, -0.21, -0.014, f); tip.rotation.x = Math.PI + 0.18; } return l; });
  const legs = [-1, 1].map((s) => { const l = limb(s * 0.1, 1.28, 0.64, 0.6, 0.052, body); mesh(new THREE.SphereGeometry(0.05, 10, 8), skin, 0, -l.low, 0.07, l.b).scale.set(0.8, 0.5, 2.4); return l; });
  let phase = 0;
  return { group, head,
    animate(dt, speed, rage) {
      phase += dt * (1.2 + speed * 2.3); const w = Math.min(1, speed / 2), t = performance.now() / 1000;
      legs.forEach((l, i) => { const p = phase + i * Math.PI; l.a.rotation.x = Math.sin(p) * 0.62 * w - 0.12; l.b.rotation.x = Math.max(0, Math.cos(p)) * 0.85 * w + 0.2; });
      arms.forEach((l, i) => { const p = phase + (1 - i) * Math.PI; l.a.rotation.x = -0.62 - rage * 0.95 + Math.sin(p) * 0.42 * w; l.b.rotation.x = -0.55 + Math.sin(p + 0.6) * 0.2; });
      body.position.y = Math.abs(Math.sin(phase)) * 0.05 * w; torso.rotation.x = 0.5 + rage * 0.25 + Math.sin(t * 1.3) * 0.03;
      const twitch = Math.sin(t * 2.3) > 0.93 || rage > 0.5 ? 1 : 0; head.rotation.z = Math.sin(t * 0.7) * 0.28 + twitch * Math.sin(t * 43) * 0.12; head.rotation.y = Math.sin(t * 0.9) * 0.45 * (1 - rage);
    } };
}
