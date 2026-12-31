import * as THREE from '../vendor/three/three.slim.js';
import { paint, glow, bake, makeBeast, makeEcho } from './creatures.js';
export const C = 3, H = 3.1;
export const WATER = 0.24;
export const at = (c, y = 0) => new THREE.Vector3(c.x * C, y, c.z * C);
/** The renderer always has exactly this many point lights: the glows that matter most from where you stand. A different number would rebuild every shader and freeze the game for up to a second. */
const LAMPS = 8;
// A pixel that a light does not reach skips the work for that light.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,', 'if ( directLight.visible ) RE_Direct( directLight,');
const view = new THREE.Frustum(), toScreen = new THREE.Matrix4(), ball = new THREE.Sphere(), poser = new THREE.Object3D(), solid = (o) => new THREE.MeshStandardMaterial(o);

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
const rippleTex = () => paint(256, (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { const x = Math.random() * s, y = Math.random() * s, r = 6 + Math.random() * 26, v = Math.random() < 0.5 ? 255 : 0; for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { if (x + ox + r < 0 || x + ox - r > s || y + oy + r < 0 || y + oy - r > s) continue; const d = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); d.addColorStop(0, `rgba(${v},${v},${v},.2)`); d.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = d; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } });
/** How each floor looks. lamp: ceiling light, fog: colour and thickness, sky: faint fill from above and below. */
const LOOKS = {
  ward: { wall: wallTex, floor: floorTex, lamp: 0xb4d6c6, fog: [0x020404, 0.085], sky: [0x46605c, 0x120c0a, 0.16] },
  flood: { wall: floodTex, floor: floodTex, lamp: 0x7fd6c0, fog: [0x010706, 0.1], sky: [0x2c6a60, 0x06201c, 0.24], water: true },
  nest: { wall: fleshTex, floor: fleshTex, veins: true, lamp: 0xff8a66, fog: [0x080202, 0.09], sky: [0x7a3428, 0x240806, 0.2], wet: 0.34 },
  engine: { wall: plateTex, floor: plateTex, lamp: 0xffb05a, fog: [0x040302, 0.075], sky: [0x5c4a34, 0x140a04, 0.12], wet: 0.62 },
};

export class World {
  constructor(canvas) {
    const ask = (strict) => canvas.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: strict }), fast = ask(true), gl = fast ?? ask(false);
    this.unaided = !fast; // the browser draws without the graphics chip
    if (!gl) throw new Error('This browser could not start 3D graphics. Update the browser, or turn on hardware acceleration in its settings.');
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, context: gl })); r.autoClear = false; r.debug.checkShaderErrors = false; // asking about errors makes the browser wait for each shader
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.camera = new THREE.PerspectiveCamera(74, 1, 0.05, 60); this.camera.rotation.order = 'YXZ';
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color(0x010202); s.fog = new THREE.FogExp2(0); s.matrixWorldAutoUpdate = false; this.skins = {}; this.kept = [];
    this.metal = solid({ color: 0x39443f, roughness: 0.5, metalness: 0.65 }); this.rust = solid({ color: 0x4a2c1c, roughness: 0.8, metalness: 0.4 }); this.dark = solid({ color: 0x050505, roughness: 1 });
    this.hot = solid({ color: 0x331100, emissive: 0xff7a1c, emissiveIntensity: 3 }); this.sign = solid({ emissiveIntensity: 2 }); this.egg = solid({ color: 0x6d2a20, emissive: 0xff4a22, roughness: 0.25 }); this.meat = solid({ bumpScale: 6, color: 0x9a5a50, roughness: 0.3, emissive: 0x7a1408 });
    this.lampGlow = solid({ color: 0x222222 }); this.lampOff = solid({ color: 0x1a1d1c }); this.shade = new THREE.MeshDepthMaterial(); // for shadows of instanced things: sharing one with everything else means switching it on every frame
    s.add((this.sky = new THREE.HemisphereLight())); this.rig = Array.from({ length: LAMPS }, () => { const l = new THREE.PointLight(0xffffff, 0); l.matrixAutoUpdate = l.matrixWorldAutoUpdate = false; s.add(l); return l; });
    const t = (this.torch = new THREE.SpotLight(0xffeccb, 42, 24, 0.46, 0.55, 1.5)); t.castShadow = true; t.shadow.mapSize.set(1024, 1024); t.shadow.camera.near = 0.2; t.shadow.bias = -0.002; s.add(t, t.target);
    this.pool = Array.from({ length: 4 }, () => glow(0xffffff, 0, 8, 1.8)); this.peek = glow(0x9fc4b4, 0, 9, 1.6); this.exitLight = glow(0xff2a18, 2, 6); this.exitLight.position.set(C, 2.4, C - 0.77); this.lasting = [...this.pool, this.peek, this.exitLight]; this.glows = [...this.lasting]; s.add(...this.lasting);
  }
  // What the floors share. Each thing is made the first time something asks for it, so a visitor never waits for a monster they will not meet.
  get beast() { return this.#keep('beast', makeBeast()); }
  get figure() { return this.#keep('figure', this.beast.twin()); } // borrows everything from the first, so it can be made the moment it appears
  get echo() { return this.#keep('echo', makeEcho()); }
  get jars() { return this.#keep('jars', Array.from({ length: 4 }, () => makeJar(this.metal))); }
  get prints() {
    const shoe = paint(64, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 20, 11, 17, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 51, 8, 10, 0, 0, 7); g.fill(); }), flat = new THREE.PlaneGeometry(0.24, 0.36); flat.rotateX(-Math.PI / 2);
    const all = new THREE.InstancedMesh(flat, solid({ color: 0x4a0d07, roughness: 0.35, map: shoe, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 1500); all.frustumCulled = false; return this.#keep('prints', Object.assign(all, { reset() { all.count = 0; } }));
  }
  get sea() {
    const group = new THREE.Group(), bump = rippleTex(), water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), solid({ color: 0x0e3a33, roughness: 0.12, metalness: 0.25, bumpMap: bump, bumpScale: 9, transparent: true, opacity: 0.8 })); water.rotation.x = -Math.PI / 2; water.receiveShadow = true;
    const ring = new THREE.RingGeometry(0.975, 1, 48); ring.rotateX(-Math.PI / 2); const rings = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0xa8e6d8, transparent: true, opacity: 0, depthWrite: false })); m.position.y = WATER + 0.015; return m; });
    group.add(water, ...rings); return this.#keep('sea', { group, water, bump, rings, next: 0, reset() { for (const m of rings) { m.visible = false; m.life = 0; } } });
  }
  /** Wears the walls of a floor that is not built yet, so the browser can prepare them. */
  get sample() { return this.#keep('sample', new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.1), this.wall, 1)); }
  #keep(name, made) { Object.defineProperty(this, name, { value: made }); for (const o of [made].flat()) { this.kept.push(o); this.#stow(o); this.scene.add(o.group ?? o); if (o.light) { this.lasting.push(o.light); this.glows.push(o.light); } } return made; }
  #stow(o) { const g = o.group ?? o; g.visible = false; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); o.reset?.(); }
  /** Make what a floor needs and nothing has asked for yet, one thing at a time, so the page can answer the player in between. */
  async prepare(name, echo, breathe) {
    for (const make of [() => this.jars, () => (LOOKS[name].water ? this.sea : this.prints), () => echo && this.echo, () => (this.sample.material = this.skin(name).wall)]) { make(); await breathe(); }
  }
  /** Textures are painted once per floor, the first time it is needed. */
  skin(name) {
    if (this.skins[name]) return this.skins[name]; const L = LOOKS[name], w = L.wall(), f = L.floor === L.wall ? w : L.floor(), all = new Set([w, f]);
    const wall = new THREE.MeshStandardMaterial({ map: w, bumpMap: w, bumpScale: name === 'nest' ? 7 : 2, roughness: L.wet ?? 0.88 }), floor = new THREE.MeshStandardMaterial({ map: f, bumpMap: f, bumpScale: 1.5, roughness: L.wet ?? 0.42, metalness: 0.12 });
    if (L.veins) { const v = veinTex(); all.add(v); for (const m of [wall, floor]) { m.emissiveMap = v; m.emissive = new THREE.Color(0xff3a22); m.emissiveIntensity = 0.1; } }
    for (const t of all) this.renderer.initTexture(t); return (this.skins[name] = { wall, floor });
  }
  build(level, look = 'ward') {
    const L = (this.look = LOOKS[look]), { grid, size } = level, s = this.scene, box = (x, y, z) => new THREE.BoxGeometry(x, y, z); this.level = level; for (const o of this.kept) this.#stow(o); this.clock = 0; this.props = []; Object.assign(this, this.skin(look));
    if (this.set) { s.remove(this.set); this.set.traverse((o) => { o.geometry?.dispose(); o.dispose?.(); }); }
    const set = (this.set = new THREE.Group()), loose = (this.loose = []); this.pistons = new THREE.Group(); set.add(this.pistons); loose.push(this.pistons);
    this.sky.color.setHex(L.sky[0]); this.sky.groundColor.setHex(L.sky[1]); this.sky.intensity = L.sky[2]; s.fog.color.setHex(L.fog[0]); s.fog.density = L.fog[1];
    const add = (geo, mat, x, y, z, parent = set) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const many = (geo, mat, n, order, x = 0, y = 0, z = 0) => { const m = new THREE.InstancedMesh(geo, mat, n); m.position.set(x, y, z); m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = order; m.customDepthMaterial = this.shade; set.add(m); return m; };
    const walls = (this.walls = []), living = new Set((level.gates ?? []).map((q) => q.x + ',' + q.z)), hollow = (x, z) => grid[z]?.[x] === 0 || living.has(x + ',' + z);
    for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) if (!hollow(x, z) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => hollow(x + a, z + b))) walls.push({ x, z, d: 0 });
    this.wallMesh = many(box(C, H, C), this.wall, walls.length, 1); this.wallMesh.castShadow = true; this.stood = null;
    const span = size * C, mid = ((size - 1) * C) / 2, plane = new THREE.PlaneGeometry(span, span); for (let i = 0; i < plane.attributes.uv.count; i++) plane.attributes.uv.setXY(i, plane.attributes.uv.getX(i) * size, plane.attributes.uv.getY(i) * size);
    const same = new THREE.Matrix4(), fl = many(plane, this.floor, 1, 2, mid, 0, mid), ce = many(plane, this.wall, 1, 2, mid, H, mid); fl.setMatrixAt(0, same); fl.rotation.x = -Math.PI / 2; ce.setMatrixAt(0, same); ce.rotation.x = Math.PI / 2; // instanced like the walls, so all three share one shader
    const pipe = new THREE.CylinderGeometry(0.07, 0.07, C, 8), drum = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14);
    for (const c of level.cells) {
      const h = (c.x * 7 + c.z * 13) % 10;
      if (!grid[c.z][c.x - 1] && !grid[c.z][c.x + 1]) { const p = add(pipe, this.rust, c.x * C, H - 0.2, c.z * C + 0.9); p.rotation.z = Math.PI / 2; }
      if ((h === 3 || (look !== 'ward' && h < 4)) && !hollow(c.x + 1, c.z) && !hollow(c.x, c.z + 1)) this.#prop(look, add, drum, c.x * C + 1.1, c.z * C + 1.1, h);
    }
    if (L.water) { const { group, bump, water } = this.sea; group.visible = true; bump.repeat.set(size * 1.3, size * 1.3); water.position.set(mid, WATER, mid); water.scale.set(span, span, 1); }
    const stalk = new THREE.CylinderGeometry(0.1, 0.27, H, 9, 14); { const p = stalk.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), n = 1 + 0.16 * Math.sin(y * 9) + 0.1 * Math.sin(y * 21 + p.getX(i) * 14); p.setXYZ(i, p.getX(i) * n + Math.sin(y * 2.3) * 0.1, y, p.getZ(i) * n + Math.cos(y * 2.9) * 0.08); } stalk.computeVertexNormals(); }
    if (living.size) this.meat.map = this.meat.bumpMap = this.wall.map; this.gates = (level.gates ?? []).map((q) => { // tendrils from floor and ceiling, laced together, that draw back
      const m = many(stalk, this.meat, 11, 0, q.x * C, 0, q.z * C), light = glow(0xff4a30, 0.8, 4); m.castShadow = true; if (q.dx) m.rotation.y = Math.PI / 2; m.frustumCulled = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H / 2, 0), 2.5); light.position.y = 1.5; m.add(light); // what sticks out of the room is out of sight anyway
      return Object.assign(q, { open: false, k: 0, stalks: m, light, pos: m.position });
    });
    this.lockers = level.lockers.map((l) => {
      const g = new THREE.Group(); g.position.set(l.x * C + l.dx * 1.18, 0, l.z * C + l.dz * 1.18); g.rotation.y = Math.atan2(-l.dx, -l.dz); set.add(g);
      add(box(0.85, 2.05, 0.6), this.metal, 0, 1.03, 0, g);
      for (let i = 0; i < 5; i++) add(box(0.5, 0.025, 0.02), this.dark, 0, 1.55 + i * 0.07, 0.305, g);
      add(box(0.04, 0.18, 0.05), this.dark, 0.32, 1.05, 0.31, g);
      return { ...l, pos: g.position };
    });
    this.fuses = level.fuses.map((f) => {
      const g = new THREE.Group(); g.position.copy(at(f, 0)); set.add(g); add(new THREE.CylinderGeometry(0.28, 0.36, 0.85, 8), this.metal, 0, 0.42, 0, g);
      const core = add(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 12), this.hot, 0, 1.05, 0, g), light = glow(0xff7a2a, 2.2, 5); core.castShadow = false; loose.push(core); light.position.y = 1.2; g.add(light);
      return { ...f, core, light, taken: false, pos: g.position };
    });
    const e = (this.exit = new THREE.Group()); e.position.set(C, 0, C - 1.47); set.add(e); add(box(1.7, 2.45, 0.12), this.metal, 0, 1.22, 0, e); add(box(0.03, 2.4, 0.14), this.dark, 0, 1.2, 0, e);
    this.exitLamp = add(box(0.7, 0.14, 0.12), this.sign, 0, 2.65, 0.05, e); this.sign.emissive.setHex(0xff1a10); this.exitLight.color.setHex(0xff2a18);
    this.lampGlow.emissive.setHex(L.lamp); this.lampGlow.emissiveIntensity = 2; this.lamps = level.lamps.map((l) => { const m = add(box(1.1, 0.06, 0.2), l.dead ? this.lampOff : this.lampGlow, l.x * C, H - 0.05, l.z * C); m.castShadow = false; return { ...l, pos: m.position }; }).filter((l) => !l.dead);
    bake(set, loose); s.add(set);

    this.printed = 0; this.trodden = new Set(); for (const l of [...this.pool, this.peek]) l.intensity = 0; this.glows = [...this.lasting, ...[...this.fuses, ...this.gates].map((o) => o.light)];
  }
  /** Call right before drawing: puts near walls first, so the ones behind them cost nothing, and gives the real lamps to the glows that matter most. */
  frame() {
    const cam = this.camera, x = Math.round(cam.position.x / C), z = Math.round(cam.position.z / C), stood = x + z * 1000;
    if (stood !== this.stood) { this.stood = stood; for (const w of this.walls) w.d = (w.x - x) ** 2 + (w.z - z) ** 2; this.walls.sort((a, b) => a.d - b.d).forEach((w, i) => this.wallMesh.setMatrixAt(i, toScreen.makeTranslation(w.x * C, H / 2, w.z * C))); this.wallMesh.instanceMatrix.needsUpdate = true; }
    for (const o of this.scene.children) if (o.visible) o.updateMatrixWorld(); this.renderer.shadowMap.autoUpdate = this.torch.intensity > 0;
    view.setFromProjectionMatrix(toScreen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const g of this.glows) g.worth = this.#worth(g); this.glows.sort((a, b) => b.worth - a.worth);
    this.rig.forEach((l, i) => { const g = this.glows[i]; l.intensity = g?.worth ? g.intensity : 0; if (l.intensity) { l.color.copy(g.color); l.distance = g.distance; l.decay = g.decay; l.matrixWorld.copyPosition(g.matrixWorld); } });
  }
  /** How much a glow can change the picture: nothing when it is off, hidden or behind you, and less the further away it is. */
  #worth(g) {
    if (!(g.intensity > 0)) return 0; for (let o = g; o; o = o.parent) if (!o.visible) return 0;
    ball.center.setFromMatrixPosition(g.matrixWorld); ball.radius = g.distance; if (!view.intersectsSphere(ball)) return 0;
    const d = ball.center.distanceTo(this.camera.position), haze = this.scene.fog.density * Math.max(0, d - g.distance); return ((g.intensity * g.distance ** 2) / Math.max(1, d * d)) * Math.exp(-haze * haze);
  }
  /** Draw everything that has been made once, out of sight, so nothing has to be prepared in the middle of a run. */
  rehearse(draw) {
    const hidden = [], culled = [], empty = []; this.scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } if (o.count === 0) { empty.push(o); o.count = 1; } }); const torch = this.torch.intensity; this.torch.intensity = 1;
    draw(); for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true; for (const o of empty) o.count = 0; this.torch.intensity = torch;
  }
  /** Leave a footprint pointing the way the player walked. */
  footprint(p, angle) {
    if (this.look.water) return this.ripple(p, 1);
    const spot = Math.round(p.x / 0.6) + ',' + Math.round(p.z / 0.6); if (this.trodden.has(spot)) return; this.trodden.add(spot); // one clear trail, not a smear
    const i = this.printed++ % 1500, side = i % 2 ? 0.12 : -0.12, m = new THREE.Matrix4().makeRotationY(angle), all = this.prints.instanceMatrix; m.setPosition(p.x + Math.cos(angle) * side, 0.012, p.z - Math.sin(angle) * side);
    this.prints.setMatrixAt(i, m); this.prints.visible = true; this.prints.count = Math.min(1500, this.printed); all.addUpdateRange(i * 16, 16); all.needsUpdate = true;
  }
  ripple(p, k) { if (!this.look.water) return; const m = this.sea.rings[this.sea.next++ % 24]; m.position.x = p.x; m.position.z = p.z; m.life = 1; m.k = k; m.visible = true; }
  #prop(look, add, drum, x, z, h) {
    if (look === 'nest') { for (let i = 0; i < 6; i++) { const r = 0.12 + ((i * 7 + h) % 5) * 0.045; add(new THREE.SphereGeometry(r, 14, 12), this.egg, x - 0.25 + (i % 3) * 0.24, r * 1.1, z - 0.15 + ((i / 3) | 0) * 0.27).scale.y = 1.35; } return; }
    if (look === 'engine') { add(new THREE.CylinderGeometry(0.27, 0.32, 1.1, 14), this.metal, x, 0.55, z); add(new THREE.CylinderGeometry(0.11, 0.11, 1.5, 12), this.rust, x, 1.3, z, this.pistons); add(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 14), this.metal, x, 2.1, z, this.pistons); return; }
    const d = add(drum, this.rust, x, 0.45, z); if (look === 'flood') { d.rotation.z = 1.35; this.loose.push(d); this.props.push((t) => { d.position.y = 0.26 + Math.sin(t * 0.9 + h) * 0.04; d.rotation.x = Math.sin(t * 0.6 + h) * 0.12; }); }
  }
  /** Everything on a floor that moves by itself or with the player's heart. */
  live(dt, beat) {
    this.clock += dt; for (const f of this.props) f(this.clock); if (this.look.veins) this.wall.emissiveIntensity = this.floor.emissiveIntensity = 0.05 + beat * 0.42;
    this.egg.emissiveIntensity = 0.12 + beat * 0.75; this.pistons.position.y = beat * 0.35; // eggs and pistons, driven by your heart
    if (this.look.water) this.sea.bump.offset.set(this.clock * 0.012, this.clock * 0.008); if (this.look.water) for (const m of this.sea.rings) if (m.visible) { m.life -= dt / 1.7; if (m.life <= 0) m.visible = false; else { m.scale.setScalar(0.25 + (1 - m.life) * 1.9 * m.k); m.material.opacity = m.life * m.life * 0.22; } }
    this.meat.emissiveIntensity = 0.12 + beat * 0.5; for (const q of this.gates) {
      q.k = Math.min(1, Math.max(0, q.k + (q.open ? dt : -dt) / 0.7)); const e = q.k * q.k * (3 - 2 * q.k); q.light.intensity = 0.5 + beat * 0.9 + e; if (q.pos.distanceToSquared(this.camera.position) > 900) continue; // lost in the fog
      for (let i = 0; i < 11; i++) { const up = i % 2; poser.position.set(-1.4 + i * 0.28, H / 2 + (up ? 1 : -1) * e * H * 0.93, ((i * 5) % 3 - 1) * 0.16); poser.rotation.set(up ? Math.PI : 0, i * 1.7, Math.sin(this.clock * 0.8 + i * 2) * 0.05); poser.scale.set(1 + beat * 0.12, 1, 1 + beat * 0.12); poser.updateMatrix(); q.stalks.setMatrixAt(i, poser.matrix); } q.stalks.instanceMatrix.needsUpdate = true;
    }
  }
  /** The four working ceiling lamps nearest to the player. */
  light(p, level, alarm = 0) {
    for (const l of this.lamps) l.d = l.pos.distanceToSquared(p); this.lamps.sort((a, b) => a.d - b.d);
    this.pool.forEach((l, i) => { const n = this.lamps[i]; l.intensity = n ? 5 * level : 0; if (n) l.position.set(n.pos.x, H - 0.4, n.pos.z); l.color.setHex(alarm ? 0xff3a22 : this.look.lamp); });
    this.lampGlow.emissiveIntensity = 2.4 * level; this.lampGlow.emissive.setHex(alarm ? 0xff2412 : this.look.lamp);
  }
}

/** A heart in a jar: drop it and the Listener comes to it instead of you. */
const glass = new THREE.MeshStandardMaterial({ color: 0x9fd8c8, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false }), blood = new THREE.MeshStandardMaterial({ color: 0x5a0a0a, emissive: 0xa01208, emissiveIntensity: 1, roughness: 0.3 });
function makeJar(metal) {
  const group = new THREE.Group(), add = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; group.add(o); return o; };
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 16), metal, 0.02); add(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 16), metal, 0.36);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.32, 16, 1, true), glass, 0.19);
  const heart = add(new THREE.SphereGeometry(0.065, 16, 12), blood, 0.19); heart.scale.set(0.9, 1.25, 0.9);
  bake(group, [heart]); const light = glow(0x55d8b0, 0.9, 3.5); light.position.y = 0.45; group.add(light);
  return { group, heart, light };
}
