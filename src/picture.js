// From the 3D scene to the screen: bright things bleed light, colours go through film, and fear bends the lens.
// Gives the same picture as three.js's own bloom and output passes, but does everything after the bloom in one step.
import * as THREE from '../vendor/three/three.slim.js';
const REACH = [6, 10, 14, 18, 22], STEPS = 11; // how far to blur the picture at 1/2, 1/4, 1/8, 1/16 and 1/32 of its size
/** A bell curve as pairs of neighbours, so that one texture read covers two pixels. */
function bell(reach) {
  const w = (i) => (i < reach ? (0.39894 * Math.exp((-0.5 * i * i) / (reach / 3) ** 2)) / (reach / 3) : 0), at = new Float32Array(STEPS), share = new Float32Array(STEPS); let pairs = 0;
  for (let i = 1; i < reach; i += 2) { share[pairs] = w(i) + w(i + 1); at[pairs] = (i * w(i) + (i + 1) * w(i + 1)) / share[pairs]; pairs++; } return { middle: w(0), at, share, pairs };
}
const buffer = (depthBuffer = false) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer });
const filter = (values, code) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }])), vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + code, blending: THREE.NoBlending, depthTest: false, depthWrite: false });

export class Picture {
  constructor(renderer) {
    this.renderer = renderer; this.raw = buffer(true); this.bright = buffer(); this.sizes = REACH.map((r) => ({ ...bell(r), across: buffer(), down: buffer(), x: new THREE.Vector2(), y: new THREE.Vector2() }));
    const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 3, 0, -1, -1, 0, 3, -1, 0]), 3)); shape.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 2, 0, 0, 2, 0]), 2)); this.sheet = new THREE.Mesh(shape); this.sheet.frustumCulled = false; this.eye = new THREE.Camera();
    this.pick = filter({ map: this.raw.texture }, 'uniform sampler2D map;void main(){vec4 c=clamp(texture2D(map,u),0.,65504.);gl_FragColor=c*smoothstep(.75,.76,luminance(c.rgb));}');
    this.blur = filter({ map: null, way: null, middle: 0, at: null, share: null, pairs: 0 }, `uniform sampler2D map;uniform vec2 way;uniform float middle,at[${STEPS}],share[${STEPS}];uniform int pairs;
      void main(){vec3 c=textureLod(map,u,0.).rgb*middle;for(int i=0;i<pairs;i++){vec2 o=way*at[i];c+=(textureLod(map,u+o,0.).rgb+textureLod(map,u-o,0.).rgb)*share[i];}gl_FragColor=vec4(c,1.);}`);
    this.join = filter(Object.fromEntries(this.sizes.map((s, i) => ['m' + i, s.down.texture])), 'uniform sampler2D m0,m1,m2,m3,m4;void main(){gl_FragColor=vec4((texture2D(m0,u).rgb+texture2D(m1,u).rgb+texture2D(m2,u).rgb+texture2D(m3,u).rgb+texture2D(m4,u).rgb)*.684,1.);}');
    this.lens = filter({ raw: this.raw.texture, bloom: this.sizes[0].across.texture, toneMappingExposure: 1.15, time: 0, fear: 0, beat: 0, hurt: 0 }, `uniform sampler2D raw,bloom;uniform float time,fear,beat,hurt;
      #include <tonemapping_pars_fragment>
      float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 film(vec2 p){return sRGBTransferOETF(vec4(ACESFilmicToneMapping(texture2D(raw,p).rgb+texture2D(bloom,p).rgb),1.)).rgb;}
      void main(){vec2 c=u-.5;float r=dot(c,c);vec2 w=u-c*r*(.04+fear*.1+beat*fear*.09);vec2 o=c*r*(.012+fear*.045+hurt*.1);
      vec3 k=vec3(film(w+o).r,film(w).g,film(w-o).b);
      float l=dot(k,vec3(.3,.59,.11));k=mix(k,vec3(l)*vec3(1.05,.98,.92),fear*.45);
      k*=1.-smoothstep(.1,.62-fear*.17-beat*fear*.08,r);k+=vec3(.2,.004,0.)*(beat*fear*.45+hurt)*smoothstep(.06,.5,r);
      k+=(n(u*913.+fract(time)*7.)-.5)*(.018+fear*.03);gl_FragColor=vec4(max(k,0.),1.);}`);
  }
  /** The window in points, and how many pixels to draw for each point. The last step is always sharp, so a coarser scene hides behind film grain. */
  size(width, height, scale) {
    const n = (v) => Math.max(1, Math.round(v)), sharp = Math.max(scale, Math.min(1, devicePixelRatio)); this.renderer.setSize(n(width * sharp), n(height * sharp), false);
    let w = n(width * scale), h = n(height * scale); this.raw.setSize(w, h); w = n(w / 2); h = n(h / 2); this.bright.setSize(w, h);
    for (const s of this.sizes) { s.across.setSize(w, h); s.down.setSize(w, h); s.x.set(1 / w, 0); s.y.set(0, 1 / h); w = n(w / 2); h = n(h / 2); }
  }
  #apply(filter, to) { this.sheet.material = filter; this.renderer.setRenderTarget(to); this.renderer.render(this.sheet, this.eye); }
  #smear(from, to, s, way) { const u = this.blur.uniforms; u.map.value = from.texture; u.way.value = way; u.middle.value = s.middle; u.at.value = s.at; u.share.value = s.share; u.pairs.value = s.pairs; this.#apply(this.blur, to); }
  draw(world, time = 0, fear = 0, beat = 0, hurt = 0) {
    world.frame(); this.renderer.setRenderTarget(this.raw); this.renderer.render(world.scene, world.camera);
    this.#apply(this.pick, this.bright); let from = this.bright; for (const s of this.sizes) { this.#smear(from, s.across, s, s.x); this.#smear(s.across, s.down, s, s.y); from = s.down; }
    this.#apply(this.join, this.sizes[0].across); const u = this.lens.uniforms; u.time.value = time; u.fear.value = fear; u.beat.value = beat; u.hurt.value = hurt; this.#apply(this.lens, null);
  }
  /** Prepare every shader while the page stays responsive, then draw everything once. After this, playing never has to stop for one. */
  async warm(world) {
    const r = this.renderer, waits = [], ready = (what, camera, to) => { r.setRenderTarget(to); waits.push(r.compileAsync(what, camera)); };
    ready(world.scene, world.camera, this.raw); for (const [filter, to] of [[this.pick, this.bright], [this.blur, this.bright], [this.join, this.bright], [this.lens, null]]) { this.sheet.material = filter; ready(this.sheet, this.eye, to); }
    await Promise.all(waits); world.rehearse(() => this.draw(world));
  }
}
