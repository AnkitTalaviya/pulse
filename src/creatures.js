// Both monsters, built entirely from code.
import * as THREE from '../vendor/three/three.slim.js';
export function paint(size, fn) { const c = document.createElement('canvas'); c.width = c.height = size; fn(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }

/** Somewhere light comes from. Not a lamp for the renderer: world.js gives its few real lamps to the glows that matter most. */
export const glow = (color, intensity, distance, decay = 2) => Object.assign(new THREE.Object3D(), { color: new THREE.Color(color), intensity, distance, decay });

/** Join the shapes of many meshes into one, each where it stands as seen from `back`. All of them have the same three attributes and an index. */
function weld(meshes, back) {
  const sum = (size) => meshes.reduce((n, m) => n + size(m.geometry), 0), verts = sum((g) => g.attributes.position.count), out = new THREE.BufferGeometry(), place = new THREE.Matrix4(), turn = new THREE.Matrix3();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) out.setAttribute(name, new THREE.BufferAttribute(new Float32Array(verts * size), size));
  const index = new (verts > 65535 ? Uint32Array : Uint16Array)(sum((g) => g.index.count)); let i = 0, first = 0;
  for (const { geometry: g, matrixWorld } of meshes) {
    const n = g.attributes.position.count, copy = (name) => { const { array, itemSize } = out.attributes[name], a = new THREE.BufferAttribute(array.subarray(first * itemSize, (first + n) * itemSize), itemSize); a.array.set(g.attributes[name].array); return a; };
    place.multiplyMatrices(back, matrixWorld); copy('position').applyMatrix4(place); copy('normal').applyNormalMatrix(turn.getNormalMatrix(place)); copy('uv'); const from = g.index.array; for (let k = 0; k < from.length; k++) index[i++] = from[k] + first; first += n;
  }
  return out.setIndex(new THREE.BufferAttribute(index, 1));
}
/** Turn everything that never moves by itself into one mesh for each moving part and material. The picture stays the same, with a fraction of the work. */
export function bake(root, moving = []) {
  root.updateMatrixWorld(true); const parts = new Set([root, ...moving]), piles = new Map();
  root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || parts.has(o)) return; let part = o.parent; while (!parts.has(part)) part = part.parent; const id = [part.id, o.material.id, o.castShadow, o.receiveShadow].join(); if (!piles.has(id)) piles.set(id, { part, like: o, all: [] }); piles.get(id).all.push(o); });
  for (const { part, like, all } of piles.values()) { const mesh = new THREE.Mesh(weld(all, part.matrixWorld.clone().invert()), like.material); mesh.castShadow = like.castShadow; mesh.receiveShadow = like.receiveShadow; mesh.matrixAutoUpdate = false; for (const o of all) o.removeFromParent(); part.add(mesh); }
  const tidy = (o) => { for (const c of [...o.children]) tidy(c); if (o.isGroup && !o.children.length && !parts.has(o)) o.removeFromParent(); }; tidy(root); return root;
}

const put = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
const joint = (x, y, z, p) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
// Lathe profile, so bones, knuckles and wasted muscle show.
const turned = (rows) => new THREE.LatheGeometry(new THREE.SplineCurve(rows.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(28), 14);
const lumpy = (g, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + k * Math.sin(x * 31 + y * 17) * Math.cos(z * 27 - y * 23); p.setXYZ(i, x * n, y, z * n); } g.computeVertexNormals(); return g; };
const hide = (base, raw) => paint(256, (g, s) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < 0.6 ? 'rgba(20,8,8,.22)' : 'rgba(200,180,155,.1)'; g.beginPath(); g.ellipse(Math.random() * s, Math.random() * s, 2 + Math.random() * 16, 1 + Math.random() * 5, Math.random() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < raw; i++) { const x = Math.random() * s, y = Math.random() * s, r = 8 + Math.random() * 26; g.fillStyle = 'rgba(96,8,8,.75)'; g.beginPath(); for (let a = 0; a < 7; a += 0.7) g.lineTo(x + Math.cos(a) * r * (0.6 + Math.random() * 0.5), y + Math.sin(a) * r * (0.6 + Math.random() * 0.5)); g.fill(); g.strokeStyle = 'rgba(190,60,45,.5)'; for (let k = -2; k < 3; k++) { g.beginPath(); g.moveTo(x - r * 0.5, y + k * 5); g.lineTo(x + r * 0.5, y + k * 5 + 3); g.stroke(); } }
  g.strokeStyle = 'rgba(45,6,10,.6)'; for (let i = 0; i < 30; i++) { let x = Math.random() * s, y = Math.random() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo((x += Math.random() * 22 - 11), (y += Math.random() * 20)); g.stroke(); }
});
const gore = () => new THREE.MeshStandardMaterial({ color: 0x4a0b0a, roughness: 0.16 });
const boneMat = () => new THREE.MeshStandardMaterial({ color: 0x9c8d6e, roughness: 0.45 });

function limb(skin, x, y, up, low, r, parent) {
  const a = joint(x, y, 0, parent); put(new THREE.SphereGeometry(r * 1.2, 12, 10), skin, 0, 0, 0, a); put(turned([[r * 0.9, 0], [r * 1.2, -up * 0.25], [r * 0.6, -up * 0.75], [r * 0.9, -up]]), skin, 0, 0, 0, a);
  const b = joint(0, -up, 0, a); put(new THREE.SphereGeometry(r, 12, 10), skin, 0, 0, 0, b); put(turned([[r * 0.9, 0], [r * 0.95, -low * 0.22], [r * 0.45, -low * 0.8], [r * 0.6, -low]]), skin, 0, 0, 0, b); return { a, b, low };
}
function claws(skin, bone, l, k = 1) {
  put(new THREE.SphereGeometry(0.038 * k, 10, 8), skin, 0, -l.low - 0.03, 0, l.b).scale.set(1.1, 1.5, 0.6);
  for (let i = 0; i < 4; i++) { const f = joint((i - 1.5) * 0.021 * k, -l.low - 0.07 * k, 0, l.b); f.rotation.set(-0.12 - i * 0.05, 0, (i - 1.5) * 0.15); put(new THREE.CylinderGeometry(0.009, 0.007, 0.14 * k, 6), skin, 0, -0.07 * k, 0, f); put(new THREE.ConeGeometry(0.008, 0.19 * k, 6), bone, 0, -0.22 * k, -0.014, f).rotation.x = Math.PI + 0.18; }
}

/** The Listener: tall, eyeless, and all limbs. */
export function makeBeast() {
  const tex = hide('#8a7d74', 13), skin = new THREE.MeshStandardMaterial({ color: 0x4a3d38, map: tex, bumpMap: tex, bumpScale: 5, roughness: 0.36 }), gum = gore(), hole = new THREE.MeshBasicMaterial({ color: 0x000000 }), bone = boneMat(), flap = new THREE.MeshStandardMaterial({ color: 0x5c4038, map: tex, roughness: 0.5, side: THREE.DoubleSide }), drool = new THREE.MeshStandardMaterial({ color: 0xb0a898, transparent: true, opacity: 0.55, roughness: 0.05 });
  const group = new THREE.Group(); group.rotation.order = 'YXZ'; const body = joint(0, 0, 0, group), torso = joint(0, 1.22, 0, body), sway = [];
  put(lumpy(turned([[0.001, -0.12], [0.13, -0.06], [0.12, 0.06], [0.07, 0.2], [0.13, 0.36], [0.185, 0.54], [0.18, 0.7], [0.09, 0.82], [0.045, 0.88]]), 0.08), skin, 0, 0, 0, torso).scale.set(1.2, 1, 0.78);
  for (let i = 0; i < 7; i++) { const r = put(new THREE.TorusGeometry(0.168 - i * 0.013, 0.013, 6, 24, Math.PI * 1.7), i % 3 ? skin : bone, 0, 0.66 - i * 0.056, 0, torso); r.rotation.set(Math.PI / 2 + 0.22, 0, -Math.PI * 0.35); r.scale.set(1.2, 0.86, 1); }
  for (let i = 0; i < 10; i++) put(new THREE.ConeGeometry(0.022, 0.13, 6), i % 2 ? bone : skin, 0, 0.05 + i * 0.085, -0.1 - Math.sin((i / 9) * 3.1) * 0.05, torso).rotation.x = -1.9;
  // Opened belly, with what is left hanging out.
  put(lumpy(new THREE.SphereGeometry(0.085, 18, 14), 0.2), gum, 0.01, 0.17, 0.045, torso).scale.set(0.85, 1.5, 0.55); put(new THREE.TorusKnotGeometry(0.042, 0.015, 60, 8, 3, 5), gum, 0, 0.1, 0.085, torso);
  for (let i = 0; i < 3; i++) { const g = joint((i - 1) * 0.035, 0.06, 0.09, torso); put(new THREE.CapsuleGeometry(0.012, 0.16 + i * 0.09, 4, 8), gum, 0, -0.1 - i * 0.045, 0, g); sway.push([g, i, 0.25, -0.5]); }
  const neck = joint(0, 0.84, 0.02, torso); put(turned([[0.075, -0.05], [0.042, 0.08], [0.04, 0.22], [0.06, 0.32]]), skin, 0, 0, 0, neck);
  for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.009, 0.014, 0.34, 6), gum, s * 0.038, 0.13, 0.034, neck).rotation.z = s * 0.1;
  const head = joint(0, 0.38, 0.05, neck); put(lumpy(new THREE.SphereGeometry(0.15, 40, 30), 0.07), skin, 0, 0.04, -0.03, head).scale.set(0.82, 1.32, 1.12);
  for (let i = 0; i < 26; i++) { const g = joint((Math.random() - 0.5) * 0.16, 0.16 + Math.random() * 0.06, -0.06 - Math.random() * 0.09, head), l = 0.2 + Math.random() * 0.35; put(new THREE.CylinderGeometry(0.0018, 0.0008, l, 3), hole, 0, -l / 2, 0, g); g.rotation.set(0.35 + Math.random() * 0.5, 0, (Math.random() - 0.5) * 0.9); }
  for (const s of [-1, 1]) {
    put(new THREE.SphereGeometry(0.034, 14, 10), hole, s * 0.055, 0.085, 0.104, head).scale.set(1.15, 0.85, 0.5); // torn sockets, weeping
    for (let k = 0; k < 3; k++) put(new THREE.CylinderGeometry(0.004, 0.0015, 0.09 + k * 0.03, 5), gum, s * (0.045 + k * 0.012), 0.035 - k * 0.012, 0.128 - k * 0.003, head);
    const ear = joint(s * 0.12, 0.05, -0.05, head); ear.rotation.y = s * 0.35; ear.scale.setScalar(0.72); put(lumpy(new THREE.SphereGeometry(0.085, 18, 14), 0.2), skin, s * 0.03, 0.01, 0, ear).scale.set(0.45, 1.25, 0.95); put(new THREE.SphereGeometry(0.05, 14, 10), hole, s * 0.052, 0.01, 0.02, ear).scale.set(0.4, 1.3, 0.9);
  }
  // The jaw stretches down from the cheekbones as it gets excited.
  const jaw = joint(0, -0.01, 0, head); put(new THREE.SphereGeometry(0.1, 24, 18), gum, 0, -0.12, 0.06, jaw).scale.set(0.86, 1.65, 0.78); put(new THREE.SphereGeometry(0.09, 24, 18), hole, 0, -0.12, 0.082, jaw).scale.set(0.76, 1.6, 0.76);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, k = Math.sin(a) > 0 ? 1 : -1, len = 0.03 + ((i * 7) % 5) * 0.012, t = put(new THREE.ConeGeometry(0.0068, len, 5), bone, Math.cos(a) * 0.067, -0.12 + Math.sin(a) * 0.137 - k * len * 0.4, 0.12 - Math.abs(Math.cos(a)) * 0.018, jaw); t.rotation.z = (k > 0 ? Math.PI : 0) + Math.sin(i * 5) * 0.3; t.rotation.x = k * 0.12; }
  const tongue = joint(0, -0.2, 0.09, jaw); put(turned([[0.02, 0], [0.024, -0.08], [0.012, -0.2], [0.001, -0.27]]), gum, 0, 0, 0, tongue); sway.push([tongue, 4, 0.3, -0.35]);
  for (let i = 0; i < 4; i++) { const d = joint((i - 1.5) * 0.03, -0.25, 0.1, jaw); put(new THREE.CylinderGeometry(0.0022, 0.001, 0.12 + (i % 2) * 0.12, 4), drool, 0, -0.08, 0, d); sway.push([d, i * 2, 0.15, 0]); }
  const arms = [-1, 1].map((s) => { const l = limb(skin, s * 0.2, 0.72, 0.66, 0.74, 0.04, torso); l.a.rotation.z = s * 0.16; claws(skin, bone, l);
    for (let i = 0; i < 3; i++) { const f = joint(0, -0.12 - i * 0.2, -0.02, i < 2 ? l.a : l.b), h = 0.14 + i * 0.07; put(new THREE.PlaneGeometry(0.07 - i * 0.012, h, 2, 3), flap, 0, -h / 2, -0.02, f); sway.push([f, i + s, 0.35, 0.3]); } return l; });
  // Withered second pair, always scratching at the air.
  const small = [-1, 1].map((s) => { const l = limb(skin, s * 0.13, 0.42, 0.22, 0.26, 0.019, torso); l.a.position.z = 0.06; claws(skin, bone, l, 0.55); return l; });
  const legs = [-1, 1].map((s) => { const l = limb(skin, s * 0.1, 1.28, 0.64, 0.6, 0.052, body); put(new THREE.SphereGeometry(0.05, 10, 8), skin, 0, -l.low, 0.07, l.b).scale.set(0.8, 0.5, 2.4); return l; });
  bake(group, [body, torso, neck, head, jaw, ...sway.map(([g]) => g), ...[...arms, ...small, ...legs].flatMap((l) => [l.a, l.b])]);
  return wake({ group, body, torso, neck, head, jaw, sway, arms, small, legs });
}
/** Teach a Listener to move. */
function wake(bones) {
  const { group, body, torso, neck, head, jaw, sway, arms, small, legs } = bones; let phase = 0, low = 0, gape = 0;
  /** Another one just like it. It shares the shapes and the skin, so it costs next to nothing. */
  const twin = () => { const copy = group.clone(), from = [], to = []; group.traverse((o) => from.push(o)); copy.traverse((o) => to.push(o)); const swap = (x) => (x.isObject3D ? to[from.indexOf(x)] : Array.isArray(x) ? x.map(swap) : typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, swap(v)])) : x); return wake(swap(bones)); };
  /** crawl: 0 upright, 1 on all fours. open: how far the jaw hangs. */
  return { group, head, twin, reset() { phase = low = gape = 0; }, animate(dt, speed, rage, { crawl = rage, open = rage } = {}) {
    low += (crawl - low) * Math.min(1, dt * 6); gape += (open - gape) * Math.min(1, dt * 9); phase += dt * (1.2 + speed * (2.3 + low * 0.7)); const w = Math.min(1, speed / 2), t = performance.now() / 1000, pitch = 0.5 + low * 0.78 + Math.sin(t * 1.3) * 0.03;
    legs.forEach((l, i) => { const p = phase + i * (Math.PI - low * 0.9); l.a.rotation.x = Math.sin(p) * (0.62 + low * 0.25) * w - 0.12 - low * 0.75; l.b.rotation.x = Math.max(0, Math.cos(p)) * 0.85 * w + 0.2 + low * 1.35; l.a.rotation.z = (i ? 1 : -1) * low * 0.35; });
    arms.forEach((l, i) => { const p = phase + (1 - i) * (Math.PI - low * 0.9); l.a.rotation.x = -pitch - 0.12 - low * 0.3 + Math.sin(p) * (0.42 + low * 0.45) * w; l.a.rotation.z = (i ? 1 : -1) * (0.16 + low * 0.3); l.b.rotation.x = -0.55 + low * 0.3 + Math.sin(p + 0.6) * 0.2; });
    small.forEach((l, i) => { l.a.rotation.set(-1.15 + Math.sin(t * 7 + i * 2) * 0.3, 0, (i ? 1 : -1) * 0.35); l.b.rotation.x = -1 + Math.sin(t * 11 + i) * 0.45; });
    body.position.y = Math.abs(Math.sin(phase)) * 0.05 * w - low * 0.42; torso.rotation.x = pitch; torso.rotation.z = Math.sin(phase) * low * 0.14 * w; neck.rotation.x = 0.35 - low * 1.15;
    const twitch = Math.sin(t * 2.3) > 0.93 || rage > 0.5 ? 1 : 0; head.rotation.z = Math.sin(t * 0.7) * 0.3 * (1 - rage * 0.6) + twitch * Math.sin(t * 43) * 0.12; head.rotation.y = Math.sin(t * 0.9) * 0.45 * (1 - rage);
    jaw.scale.set(1 + gape * 0.22, 0.85 + gape * 0.75, 1 + gape * 0.1); for (const [g, o, k, x] of sway) { g.rotation.x = x - pitch * 0.4 + Math.sin(t * 2.1 + o) * k * 0.5; g.rotation.z = Math.sin(t * 1.7 + o * 1.3) * k * 0.5; }
  } };
}

/** The Echo: split open, its heart in step with the player's. Jerks to a new pose on every beat. */
export function makeEcho() {
  const tex = hide('#b9b3a6', 9), skin = new THREE.MeshStandardMaterial({ color: 0x57524a, map: tex, bumpMap: tex, bumpScale: 4, roughness: 0.55 }), gum = gore(), bone = boneMat(), hole = new THREE.MeshBasicMaterial({ color: 0x000000 }), rag = new THREE.MeshStandardMaterial({ color: 0x3b3327, roughness: 0.95 });
  const group = new THREE.Group(), hips = joint(0, 0.92, 0, group), torso = joint(0, 0, 0, hips);
  put(lumpy(new THREE.SphereGeometry(0.15, 20, 14), 0.1), skin, 0, 0, 0, hips).scale.set(1.1, 0.75, 0.8); put(new THREE.CylinderGeometry(0.045, 0.06, 0.55, 10), gum, 0, 0.28, -0.06, torso);
  for (let i = 0; i < 9; i++) put(new THREE.SphereGeometry(0.036, 8, 6), bone, 0, 0.04 + i * 0.062, -0.08, torso).scale.set(1.2, 0.6, 1);
  for (const s of [-1, 1]) { const half = joint(s * 0.05, 0, -0.08, torso); half.rotation.y = s * 0.55; // ribcage prised apart like a door
    for (let i = 0; i < 7; i++) { const r = put(new THREE.TorusGeometry(0.17 - Math.abs(i - 3) * 0.012, 0.012, 6, 18, Math.PI * 0.95), bone, s * 0.07, 0.2 + i * 0.062, 0.08, half); r.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2); }
    const f = put(lumpy(new THREE.SphereGeometry(0.2, 20, 16, 0, Math.PI), 0.12), new THREE.MeshStandardMaterial({ color: 0x57524a, map: tex, roughness: 0.55, side: THREE.DoubleSide }), s * 0.11, 0.38, 0.05, half); f.scale.set(0.5, 1.35, 0.8); f.rotation.y = s * Math.PI / 2; }
  const heart = joint(0.02, 0.4, 0.04, torso), beatMat = new THREE.MeshStandardMaterial({ color: 0x7a0f0c, emissive: 0xff1a0a, emissiveIntensity: 0.6, roughness: 0.2 }); put(lumpy(new THREE.SphereGeometry(0.075, 20, 16), 0.18), beatMat, 0, 0, 0, heart).scale.set(0.95, 1.25, 0.9);
  for (let i = 0; i < 7; i++) { const v = put(new THREE.CylinderGeometry(0.009, 0.006, 0.22, 6), gum, Math.cos(i * 0.9) * 0.07, 0.1 - (i % 3) * 0.07, -0.03, heart); v.rotation.set(i, 0, i * 1.7); }
  const light = glow(0xff2010, 1, 5, 1.6); light.position.set(0, 0.42, 0.3); torso.add(light);
  const neck = joint(0, 0.62, -0.05, torso); put(turned([[0.06, 0], [0.04, 0.09], [0.05, 0.2]]), gum, 0, 0, 0, neck);
  const head = joint(0, 0.2, 0, neck); put(lumpy(new THREE.SphereGeometry(0.125, 30, 22), 0.06), skin, 0, 0.1, 0.01, head).scale.set(0.86, 1.2, 1);
  for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(0.112, 0.02, 6, 26), rag, 0, 0.115 + i * 0.027, 0.012, head).rotation.set(Math.PI / 2 + Math.sin(i * 3) * 0.16, 0.1 * (i - 1.5), 0); // blindfolded, badly
  put(new THREE.SphereGeometry(0.05, 18, 14), hole, 0, 0.035, 0.1, head).scale.set(0.42, 1.35, 0.6); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.0022, 0.0022, 0.05, 4), hole, s * 0.02, -0.025 + i * 0.016, 0.127, head).rotation.z = Math.PI / 2 + s * 0.4;
  const arms = [-1, 1].map((s) => { const l = limb(skin, s * 0.23, 0.58, 0.36, 0.4, 0.036, torso); claws(skin, bone, l, 0.8); return l; }), legs = [-1, 1].map((s) => { const l = limb(skin, s * 0.09, -0.02, 0.44, 0.42, 0.05, hips); put(new THREE.SphereGeometry(0.045, 10, 8), skin, 0, -l.low, 0.05, l.b).scale.set(0.8, 0.5, 2); return l; });
  bake(group, [torso, neck, head, heart, ...[...arms, ...legs].flatMap((l) => [l.a, l.b])]);
  const joints = [[torso, 0.12, 0.35, 0.3], [neck, -0.15, 0.5, 0.75], [head, 0, 0.4, 0.8], ...arms.flatMap((l) => [[l.a, -0.55, 0.95, 0.5], [l.b, 0.45, 0.9, 0.4]]), ...legs.flatMap((l) => [[l.a, -0.1, 0.38, 0.1], [l.b, 0.25, 0.25, 0.05]])], aim = joints.map(() => [0, 0]);
  const R = (k) => (Math.random() * 2 - 1) * k, pose = () => joints.forEach(([, x, kx, kz], i) => (aim[i] = [x + R(kx), R(kz)])); pose();
  return { group, head, light, pose, reset() { for (const [j] of joints) j.rotation.set(0, 0, 0); pose(); }, animate(dt, beat, still) {
    if (!still) joints.forEach(([j], i) => { j.rotation.x += (aim[i][0] - j.rotation.x) * Math.min(1, dt * 26); j.rotation.z += (aim[i][1] - j.rotation.z) * Math.min(1, dt * 26); });
    else head.rotation.z += Math.sin(performance.now() / 17) * 0.012; // straining against the light
    heart.scale.setScalar(1 + beat * 0.4); beatMat.emissiveIntensity = 0.4 + beat * 1.8; light.intensity = 0.4 + beat * 2.2;
  } };
}
