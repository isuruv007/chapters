/* CHAPTERS — home page: one WebGL scene, scroll-driven poses.
   Story: wordmark crop → sachet spins → tears open → slow-motion revolving pour into a glass of water
   → water turns cola → glass bursts into energy → run / ultra / swim / work photo chapters
   → everything gathers back into the sachet (ingredients) → the cola glass (flavour) → join. */
import * as THREE from 'three';
import { COLA, GLASS, createSachet, createGlass, sachetSoft } from './sachet3d.js';
import { createBackdrop, createFloor, createDust } from './backdrop.js';
import { createHud } from './hud.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => innerWidth < 820;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

let lenis = null;
if (!reduced && window.Lenis) lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
window.chapters = { lenis };

/* ------------------------------------------------------------------ poses */
const KEYS = ['camT', 'camY', 'camD', 'lookX', 'lookY', 'offX', 'sx', 'sy', 'sz', 'rx', 'ry', 'rz', 'ss', 'tear', 'pour', 'mix', 'gs', 'gx', 'fill', 'burst', 'drift', 'gather', 'photo', 'fizz', 'spin', 'mood'];
const DEFAULT = { camT: 0, camY: 0.08, camD: 3, lookX: 0, lookY: 1.6, offX: 0, sx: 0, sy: 1.6, sz: 0, rx: 0, ry: 0, rz: 0, ss: 1, tear: 0, pour: 0, mix: 0, gs: 0, gx: 0, fill: 0.72, burst: 0, drift: 0, gather: 0, photo: 0, fizz: 0, spin: 0, mood: 0 };

const hud = createHud({ go: (i) => (window.chapters.snap ? window.chapters.snap.go(i) : lenis ? lenis.scrollTo(anchors[i].y, { duration: 1.4 }) : scrollTo(0, anchors[i].y)) });

const sections = [...document.querySelectorAll('[data-pose]')];
let anchors = []; // { y, d, m, el, hot }
function computeAnchors() {
  const vh = innerHeight, max = Math.max(0, root.scrollHeight - vh);
  let pd = { ...DEFAULT }, pm = { ...DEFAULT };
  anchors = sections.map((el) => {
    const pose = JSON.parse(el.dataset.pose || '{}');
    const poseM = JSON.parse(el.dataset.poseM || '{}');
    pd = { ...pd, ...pose };
    pm = { ...pm, ...pose, ...poseM };
    const r = el.getBoundingClientRect();
    const y = Math.min(max, Math.max(0, r.top + scrollY + r.height / 2 - vh / 2));
    return { y, d: pd, m: pm, el, hot: el.dataset.hot ? JSON.parse(el.dataset.hot) : null };
  });
  hud.build(anchors);
}
const smooth = (t) => t * t * (3 - 2 * t);
function poseAt(y) {
  const set = isMobile() ? 'm' : 'd';
  if (!anchors.length) return { ...DEFAULT, _i: 0, _t: 0 };
  if (y <= anchors[0].y) return { ...anchors[0][set], _i: 0, _t: 0, _pa: 0, _pb: 0, _pf: 0 };
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i], b = anchors[i + 1];
    if (y <= b.y) {
      const raw = (y - a.y) / Math.max(1, b.y - a.y);
      const t = smooth(raw);
      const out = { _i: i, _t: raw, _pa: Math.round(a[set].photo), _pb: Math.round(b[set].photo), _pf: t };
      for (const k of KEYS) out[k] = a[set][k] + (b[set][k] - a[set][k]) * t;
      return out;
    }
  }
  const last = anchors.length - 1;
  const lp = Math.round(anchors[last][set].photo);
  return { ...anchors[last][set], _i: last, _t: 0, _pa: lp, _pb: lp, _pf: 0 };
}
const nearestIndex = (p) => Math.min(anchors.length - 1, p._i + (p._t > 0.5 ? 1 : 0));

/* line-by-line headline reveals */
document.querySelectorAll('h2').forEach((h) => {
  h.innerHTML = h.innerHTML.split(/<br\s*\/?>/i).map((l, i) => `<span class="ln"><span style="--i:${i}">${l}</span></span>`).join('');
});
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) e.target.classList.add('in'); else if (e.boundingClientRect.top > 0) e.target.classList.remove('in'); }), { threshold: 0.25 });
document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

/* ------------------------------------------------------------------ WebGL */
const canvas = document.getElementById('scene');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (err) {
  console.warn('WebGL unavailable, using fallback.', err);
}
let api = null;
if (renderer) {
  try { api = await buildScene(); } catch (err) { console.error(err); renderer = null; }
}
if (!api) root.classList.add('no-webgl');

/* Dark product-photography studio for reflections: black room, a few softbox strips. */
function studioEnvironment() {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: '#0b0a0a', side: THREE.BackSide })));
  const box = (w, h, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  };
  box(1.6, 9, -6, 1, 4, '#ffffff', 3.2);
  box(1.2, 7, 6.5, 0.5, 2, '#fff3ea', 1.6);
  box(8, 2.2, 0, 8, 0, '#ffffff', 1.4);
  box(3, 6, 2, 1, -7, '#ff3d1f', 1.2);
  box(10, 1, 0, -6, 3, '#3a2a26', 1);
  return env;
}

async function buildScene() {
  if (document.fonts) {
    await Promise.race([
      Promise.all(['400 100px "Archivo Black"', '900 extra-condensed 100px Archivo', '800 40px Archivo', '600 20px Inter'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  }
  const lowEnd = isMobile();
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowEnd ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.05, 120);
  scene.add(camera);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studioEnvironment(), 0.02).texture;
  scene.add(new THREE.HemisphereLight('#fff1e6', '#1a1010', 0.7));
  const key = new THREE.DirectionalLight('#fff4ea', 2.2); key.position.set(2.5, 4, 3.5); scene.add(key);
  const rim = new THREE.PointLight(COLA.accent, 6, 9, 1.6); rim.position.set(-1.8, 2.4, -1.6); scene.add(rim);
  const fillL = new THREE.PointLight('#9fb4ff', 1.6, 8, 2); fillL.position.set(2.2, 0.6, -1.8); scene.add(fillL);

  /* environment */
  const backdrop = createBackdrop(COLA.accent);
  scene.add(backdrop.mesh);
  const floor = createFloor(COLA.accent);
  scene.add(floor.mesh);
  const dust = createDust(lowEnd ? 500 : 1100);
  scene.add(dust.points);

  const loader = new THREE.TextureLoader();
  const photoNames = ['run', 'ultra', 'swim', 'work'];
  const photos = { d: [], m: [] };
  const loadTex = (u) => new Promise((res) => loader.load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, () => res(null)));
  photoNames.forEach((n, i) => { loadTex(`img/${n}.jpg`).then((t) => (photos.d[i] = t)); loadTex(`img/${n}-m.jpg`).then((t) => (photos.m[i] = t)); });

  /* product */
  const sachet = createSachet();
  scene.add(sachet.group);
  const glass = createGlass();
  scene.add(glass.group);

  const pointScale = () => (renderer.getPixelRatio() * innerHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const seeded = (n) => { const g = new THREE.BufferGeometry(); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(s, 4)); return g; };

  /* powder: slow-motion ballistic stream in loose clumps, crystal glints, grains sink into the water */
  const NP = lowEnd ? 6000 : 11000;
  const powderMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uMouth: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, -1, 0) }, uTarget: { value: new THREE.Vector3() }, uRad: { value: 0.2 }, uTime: { value: 0 }, uPour: { value: 0 }, uScale: { value: 600 }, uColor: { value: new THREE.Color(COLA.powder) } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform vec3 uMouth, uDir, uTarget; uniform float uTime, uPour, uScale, uRad;
      varying float vA; varying float vShade; varying float vGlint; varying float vSunk;
      void main(){
        float clump = floor(aSeed.w * 90.0) / 90.0;
        float life = fract(clump + aSeed.x * 0.04 + uTime * 0.085);
        float on = step(aSeed.x, uPour) * step(0.02, uPour);
        float T = life * 1.3;                                   // 0..1 flight, 1..1.3 sinking
        float p = min(T, 1.0);
        vec3 jit = vec3(aSeed.y, aSeed.z, fract(aSeed.w * 7.3)) - 0.5;
        vec3 start = uMouth + uDir * 0.015 + jit * vec3(0.05, 0.015, 0.03);
        float ang = fract(clump * 13.7) * 6.2831 + aSeed.y * 0.6;
        float rr = sqrt(fract(clump * 7.1)) * uRad * 0.5 + aSeed.z * 0.03;
        vec3 end = uTarget + vec3(cos(ang) * rr, 0.0, sin(ang) * rr);
        // leaves the mouth along its direction, then gravity takes over (quadratic fall)
        vec3 v0 = uDir * 0.3;
        vec3 pos = mix(start + v0 * p * (1.0 - p), end, p * p * 0.35 + p * 0.65);
        pos.y = mix(start.y + max(v0.y, 0.0) * p * (1.0 - p), end.y, p * p);
        pos.xz += jit.xz * 0.07 * p * p;
        pos.x += sin(uTime * 0.7 + aSeed.z * 20.0) * 0.01 * p;
        float sink = max(T - 1.0, 0.0) / 0.3;
        pos.y -= sink * (0.05 + aSeed.y * 0.12);
        pos.xz += jit.xz * sink * 0.12;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.0032 + aSeed.z * 0.0055) * uScale / -mv.z;
        vA = on * smoothstep(0.0, 0.03, p) * (1.0 - smoothstep(0.4, 1.0, sink));
        vSunk = sink; vShade = aSeed.y;
        vGlint = step(0.93, fract(aSeed.z * 31.0 + uTime * (0.6 + aSeed.y)));
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; varying float vA; varying float vShade; varying float vGlint; varying float vSunk;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = dot(d, d);
        if (r > 0.25 || vA < 0.01) discard;
        vec3 c = uColor * (0.65 + vShade * 0.6);
        c = mix(c, vec3(0.35, 0.12, 0.05), vSunk * 0.8);
        c += vec3(1.0, 0.95, 0.9) * vGlint * (1.0 - vSunk) * 1.4;
        gl_FragColor = vec4(c, vA * (1.0 - r * 3.0));
        #include <colorspace_fragment>
      }`,
  });
  const powder = new THREE.Points(seeded(NP), powderMat);
  powder.frustumCulled = false; powder.renderOrder = 4;
  scene.add(powder);

  /* inside the water (glass-local): dissolving plume, rising fizz, foam ring, bubbles on the wall */
  const NC = lowEnd ? 2600 : 4200;
  const innerMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uCloud: { value: 0 }, uFizz: { value: 0 }, uTop: { value: 0.7 }, uBase: { value: GLASS.base }, uR0: { value: GLASS.r0 - GLASS.wall }, uR1: { value: GLASS.r1 - GLASS.wall }, uH: { value: GLASS.H }, uScale: { value: 600 }, uCol: { value: new THREE.Color('#4a1a0a') }, uFoam: { value: new THREE.Color(COLA.foam) }, uImpact: { value: new THREE.Vector2() } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uTime, uCloud, uFizz, uTop, uBase, uR0, uR1, uH, uScale; uniform vec2 uImpact;
      varying float vA; varying float vKind;
      float rAt(float y){ return mix(uR0, uR1, y / uH); }
      void main(){
        float kind = aSeed.w < 0.45 ? 0.0 : (aSeed.w < 0.8 ? 1.0 : (aSeed.w < 0.92 ? 2.0 : 3.0));
        float h = uTop - uBase;
        vec3 pos; float size;
        if (kind < 0.5) {                       // plume: billows sink from the impact and curl outward
          float t = fract(aSeed.y + uTime * 0.06);
          float y = uTop - 0.02 - t * h * 0.95;
          float spread = (0.15 + t * 0.85) * rAt(y) * 0.85 * sqrt(aSeed.x);
          float a = aSeed.z * 6.2831 + t * 3.0 + uTime * 0.2;
          vec2 c = uImpact * (1.0 - t);
          pos = vec3(c.x + cos(a) * spread, y, c.y + sin(a) * spread);
          size = 0.03 + t * 0.09 * (0.5 + aSeed.x);
          vA = uCloud * 0.16 * sin(3.1416 * t) * (0.5 + aSeed.x);
        } else if (kind < 1.5) {                // fizz: bubbles accelerate and grow as they rise
          float t = fract(aSeed.y + uTime * (0.05 + aSeed.x * 0.08));
          float tt = t * t * 0.6 + t * 0.4;
          float y = uBase + 0.01 + h * tt;
          float r = rAt(y) * 0.88 * sqrt(aSeed.z);
          float a = aSeed.x * 6.2831;
          pos = vec3(cos(a) * r + sin(uTime * 5.0 + aSeed.y * 30.0) * 0.003 * t, y, sin(a) * r);
          size = 0.0035 + aSeed.z * 0.004 + t * 0.004;
          vA = uFizz * 0.6 * smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.95, 1.0, t));
        } else if (kind < 2.5) {                // foam ring hugging the glass at the surface
          float a = aSeed.x * 6.2831 + uTime * 0.02;
          float r = rAt(uTop) * (0.93 + aSeed.z * 0.06);
          pos = vec3(cos(a) * r, uTop + 0.006 + aSeed.y * 0.004, sin(a) * r);
          size = 0.006 + aSeed.y * 0.01;
          vA = uFizz * 0.75 * (0.6 + 0.4 * sin(uTime * 3.0 + aSeed.y * 40.0));
        } else {                                // bubbles clinging to the inner wall
          float y = uBase + 0.03 + aSeed.y * (h - 0.05);
          float a = aSeed.x * 6.2831;
          float r = rAt(y) - 0.003;
          pos = vec3(cos(a) * r, y, sin(a) * r);
          size = 0.003 + aSeed.z * 0.006;
          vA = uFizz * 0.7;
        }
        vKind = kind;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = size * uScale / -mv.z;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol, uFoam; varying float vA; varying float vKind;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = length(d);
        if (r > 0.5 || vA < 0.004) discard;
        if (vKind < 0.5) gl_FragColor = vec4(uCol, vA * smoothstep(0.5, 0.0, r));
        else if (vKind > 1.5 && vKind < 2.5) gl_FragColor = vec4(uFoam, vA * smoothstep(0.5, 0.2, r));
        else {
          float ring = smoothstep(0.5, 0.38, r) * (0.3 + 0.7 * smoothstep(0.18, 0.42, r));
          float spec = smoothstep(0.14, 0.0, length(d - vec2(-0.14, 0.14)));
          gl_FragColor = vec4(vec3(1.0, 0.93, 0.86), (ring + spec) * vA);
        }
        #include <colorspace_fragment>
      }`,
  });
  const inner = new THREE.Points(seeded(NC), innerMat);
  inner.frustumCulled = false; inner.renderOrder = 2;
  glass.group.add(inner);

  /* burst: cola droplets (ballistic, wobbling, stretched by speed) + sparks with glass glitter + shockwave */
  const ND = lowEnd ? 500 : 950;
  const dropMat = new THREE.MeshPhysicalMaterial({ color: '#3a0f05', roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1, envMapIntensity: 1.7, sheen: 0.4, sheenColor: new THREE.Color(COLA.accent) });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), dropMat, ND);
  drops.frustumCulled = false;
  const D = [];
  for (let i = 0; i < ND; i++) {
    const y = GLASS.base + Math.random() * 0.6;
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.28;
    const sp = 0.6 + Math.pow(Math.random(), 0.7) * 3.0;
    D.push({
      home: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      vel: new THREE.Vector3((Math.cos(a) + (Math.random() - 0.5) * 0.8) * sp, (0.4 + Math.random() * 1.4) * sp * 0.7, (Math.sin(a) + (Math.random() - 0.5) * 0.8) * sp * 0.8),
      size: 0.007 + Math.pow(Math.random(), 2.4) * 0.05, ph: Math.random() * 6.28, wob: 5 + Math.random() * 6,
    });
  }
  scene.add(drops);

  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uB: { value: 0 }, uDrift: { value: 0 }, uG: { value: 0 }, uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3(0, 0.45, 0) }, uTarget: { value: new THREE.Vector3() }, uScale: { value: 600 }, uCol: { value: new THREE.Color(COLA.accent) } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uB, uDrift, uG, uTime, uScale; uniform vec3 uOrigin, uTarget;
      varying float vA; varying float vHot; varying float vWhite;
      void main(){
        float th = aSeed.x * 6.2831, ph = acos(2.0 * aSeed.y - 1.0);
        vec3 dir = normalize(vec3(sin(ph) * cos(th), cos(ph) * 0.7 + 0.15, sin(ph) * sin(th)));
        float e = 1.0 - pow(1.0 - clamp(uB, 0.0, 1.0), 4.0);
        float dist = (0.8 + aSeed.z * 4.5) * (e + uDrift * 0.25);
        vec3 pos = uOrigin + dir * dist;
        pos += vec3(sin(uTime * 0.5 + aSeed.w * 30.0), cos(uTime * 0.4 + aSeed.x * 30.0), sin(uTime * 0.3 + aSeed.y * 30.0)) * 0.08 * e;
        float g = uG * uG * (3.0 - 2.0 * uG);
        pos = mix(pos, uTarget + (aSeed.xyz - 0.5) * 0.3 * (1.0 - g), g);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float flash = exp(-pow((uB - 0.2) / 0.22, 2.0));
        vHot = flash;
        vWhite = step(0.8, aSeed.w);
        float tw = vWhite > 0.5 ? step(0.55, fract(aSeed.z * 17.0 + uTime * (1.0 + aSeed.x * 2.0))) : 1.0;
        vA = step(0.001, uB) * (0.22 + 0.9 * flash) * (0.4 + aSeed.w) * (1.0 - g * 0.6) * tw;
        gl_PointSize = (0.012 + aSeed.w * 0.03) * (1.0 + flash * 1.5) * uScale / -mv.z;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; varying float vA; varying float vHot; varying float vWhite;
      void main(){
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        float k = pow(1.0 - r * 2.0, 2.2);
        vec3 c = mix(uCol, vec3(1.0, 0.85, 0.6), k * (0.4 + vHot * 0.6));
        c = mix(c, vec3(1.0), vWhite * 0.85);
        gl_FragColor = vec4(c * k, vA * k);
      }`,
  });
  const sparks = new THREE.Points(seeded(lowEnd ? 2500 : 5000), sparkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);

  const waveMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uB: { value: 0 }, uCol: { value: new THREE.Color(COLA.accent) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform float uB; uniform vec3 uCol;
      void main(){
        float r = length(vUv - 0.5) * 2.0;
        float rad = 1.0 - pow(1.0 - clamp(uB * 1.6, 0.0, 1.0), 3.0);
        float ring = exp(-pow((r - rad) / (0.03 + rad * 0.08), 2.0));
        float core = exp(-r * r * 18.0) * (1.0 - smoothstep(0.0, 0.35, uB));
        float a = (ring * (1.0 - smoothstep(0.2, 0.62, uB)) + core) * step(0.002, uB);
        gl_FragColor = vec4(mix(uCol, vec3(1.0, 0.9, 0.75), core) * a, a);
      }`,
  });
  const wave = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), waveMat);
  wave.frustumCulled = false;
  scene.add(wave);

  /* fine cola mist: thousands of tiny droplets that hang in the air after the burst */
  const mistMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uB: { value: 0 }, uDrift: { value: 0 }, uG: { value: 0 }, uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3(0, 0.45, 0) }, uTarget: { value: new THREE.Vector3() }, uScale: { value: 600 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uB, uDrift, uG, uTime, uScale; uniform vec3 uOrigin, uTarget;
      varying float vA; varying float vLit;
      void main(){
        float th = aSeed.x * 6.2831, ph = acos(2.0 * aSeed.y - 1.0);
        vec3 dir = normalize(vec3(sin(ph) * cos(th), cos(ph) * 0.6 + 0.2, sin(ph) * sin(th)));
        float e = 1.0 - pow(1.0 - clamp(uB, 0.0, 1.0), 3.0);
        float t = e + uDrift * 0.18;
        vec3 pos = uOrigin + dir * (0.3 + aSeed.z * 3.2) * t;
        pos.y -= 0.35 * min(t, 1.0) * min(t, 1.0) * (0.3 + aSeed.w);
        pos += vec3(sin(uTime * 0.4 + aSeed.w * 50.0), sin(uTime * 0.3 + aSeed.x * 40.0), cos(uTime * 0.35 + aSeed.y * 40.0)) * 0.12 * e;
        float g = uG * uG * (3.0 - 2.0 * uG);
        pos = mix(pos, uTarget + (aSeed.xyz - 0.5) * 0.2 * (1.0 - g), g);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.004 + aSeed.w * 0.012) * uScale / -mv.z;
        vA = step(0.001, uB) * (0.25 + 0.5 * aSeed.z) * (1.0 - g);
        vLit = step(0.9, fract(aSeed.w * 13.0 + uTime * 0.3));
      }`,
    fragmentShader: /* glsl */`
      varying float vA; varying float vLit;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = length(d);
        if (r > 0.5) discard;
        vec3 c = mix(vec3(0.32, 0.06, 0.02), vec3(1.0, 0.75, 0.6), vLit * 0.8 + smoothstep(0.2, 0.0, length(d - vec2(-0.12, 0.12))) * 0.5);
        gl_FragColor = vec4(c, vA * smoothstep(0.5, 0.25, r));
        #include <colorspace_fragment>
      }`,
  });
  const mist = new THREE.Points(seeded(lowEnd ? 5000 : 12000), mistMat);
  mist.frustumCulled = false;
  scene.add(mist);

  /* energy streaks: glowing lines radiating out, then a never-ending outward flow through the chapters */
  const NS = lowEnd ? 600 : 1400;
  const sGeo = new THREE.BufferGeometry();
  const sSeed = new Float32Array(NS * 2 * 4), sEnd = new Float32Array(NS * 2);
  for (let i = 0; i < NS; i++) { const r = [Math.random(), Math.random(), Math.random(), Math.random()]; for (let k = 0; k < 2; k++) { sSeed.set(r, (i * 2 + k) * 4); sEnd[i * 2 + k] = k; } }
  sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 2 * 3), 3));
  sGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 4));
  sGeo.setAttribute('aEnd', new THREE.BufferAttribute(sEnd, 1));
  const streakMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uB: { value: 0 }, uFlow: { value: 0 }, uG: { value: 0 }, uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3(0, 0.45, 0) }, uCol: { value: new THREE.Color(COLA.accent) } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; attribute float aEnd; uniform float uB, uFlow, uG, uTime; uniform vec3 uOrigin;
      varying float vA; varying float vEnd;
      void main(){
        float th = aSeed.x * 6.2831, ph = acos(2.0 * aSeed.y - 1.0);
        vec3 dir = normalize(vec3(sin(ph) * cos(th), cos(ph) * 0.8, sin(ph) * sin(th)));
        // burst phase: every streak shoots out once
        float e = 1.0 - pow(1.0 - clamp(uB * 1.4, 0.0, 1.0), 3.0);
        float headB = (0.4 + aSeed.z * 4.0) * e;
        float lenB = (0.25 + aSeed.w * 0.9) * (1.0 - e * 0.7);
        // flow phase: streaks keep pouring outward on a loop
        float life = fract(aSeed.w + uTime * (0.08 + aSeed.z * 0.1));
        float headF = 0.5 + life * 5.0;
        float lenF = 0.15 + aSeed.z * 0.5;
        float head = mix(headB, headF, uFlow), len = mix(lenB, lenF, uFlow);
        float d = aEnd > 0.5 ? head : max(0.0, head - len);
        vec3 pos = uOrigin + dir * d;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float burstA = (1.0 - smoothstep(0.55, 1.0, uB)) * step(0.001, uB);
        float flowA = sin(3.1416 * life) * 1.1;
        vA = mix(burstA * 1.6, flowA, uFlow) * (1.0 - uG) * (0.35 + aSeed.y * 0.65);
        vEnd = aEnd;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; varying float vA; varying float vEnd;
      void main(){ gl_FragColor = vec4(mix(uCol, vec3(1.0, 0.85, 0.7), vEnd * 0.8) * vA, vA * (0.3 + vEnd * 0.7)); }`,
  });
  const streaks = new THREE.LineSegments(sGeo, streakMat);
  streaks.frustumCulled = false;
  scene.add(streaks);

  /* ---------------------------------------------------------------- frame loop */
  const cur = { ...DEFAULT };
  const target = new THREE.Vector3(), mouth = new THREE.Vector3(), mouthDir = new THREE.Vector3(), tmpV = new THREE.Vector3(), gatherT = new THREE.Vector3(), localGather = new THREE.Vector3();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), vel = new THREE.Vector3(), proj = new THREE.Vector3(), focusV = new THREE.Vector2();
  const cCaus = new THREE.Color(), cClear = new THREE.Color('#d8f0ff'), cAmber = new THREE.Color('#ff8a3a');
  let last = performance.now(), time = 0, intro = 0, spinA = 0, photoF = 0;
  const SPRING = ['sx', 'sy', 'sz', 'rx', 'ry', 'rz'];
  const sv0 = Object.fromEntries(SPRING.map((k) => [k, 0]));       // spring velocities
  const prev = { rx: 0, ry: 0, rz: 0, sx: 0, sy: 0 };
  const soft = { bend: 0, bendV: 0, bx: 0, bxV: 0, twist: 0, twistV: 0, wave: 0 };
  const photoPair = [0, 0];

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile() ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 46 : 35;
    camera.updateProjectionMatrix();
    backdrop.mat.uniforms.uView.value = w / h;
    backdrop.mat.uniforms.uSide.value = w >= 820 ? 1 : 0;
    const sc = pointScale();
    [powderMat, innerMat, sparkMat, dust.mat, mistMat].forEach((m) => (m.uniforms.uScale.value = sc));
    computeAnchors();
  }
  addEventListener('resize', resize);
  resize();

  function hotPoint(name, out) {
    switch (name) {
      case 'notch': return sachet.group.localToWorld(out.copy(sachet.notchLocal));
      case 'mouth': return sachet.group.localToWorld(out.copy(sachet.mouthLocal));
      case 'sachet': return out.set(cur.sx, cur.sy, cur.sz);
      case 'surface': return out.set(cur.gx, glass.group.position.y + glass.surfaceY(), 0);
      case 'glass': return out.set(cur.gx, glass.group.position.y + 0.5, 0);
      default: return null;
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000)); last = Math.max(last, now); time += dt;
    if (lenis) lenis.raf(now);
    const y = lenis ? lenis.animatedScroll : scrollY;
    const tgt = poseAt(y);
    const k = reduced || window.chapters.settle ? 1 : 1 - Math.exp(-dt * 6);
    for (const key of KEYS) {
      if (SPRING.includes(key) && k < 1) {
        // under-damped spring: the sachet overshoots a little and settles, like a real object handed around
        const acc = (tgt[key] - cur[key]) * 42 - sv0[key] * 10.5;
        sv0[key] += acc * dt; cur[key] += sv0[key] * dt;
      } else { cur[key] += (tgt[key] - cur[key]) * k; if (SPRING.includes(key)) sv0[key] = 0; }
    }
    intro = Math.min(1, intro + dt * 0.6);
    const ie = 1 - Math.pow(1 - intro, 3);
    const calm = reduced ? 0 : 1;

    /* camera */
    const camT = cur.camT + Math.sin(time * 0.17) * 0.04 * calm;
    const camD = cur.camD * (1 + (1 - ie) * 0.35);
    target.set(cur.lookX, cur.lookY, 0);
    camera.position.set(target.x + Math.sin(camT) * camD, target.y + cur.camY * camD, target.z + Math.cos(camT) * camD);
    camera.lookAt(target);
    const W = innerWidth, H = innerHeight;
    if (Math.abs(cur.offX) > 0.001) camera.setViewOffset(W, H, -cur.offX * W, 0, W, H); else camera.clearViewOffset();
    camera.updateMatrixWorld();

    /* sachet: float, slow spin, little taps while pouring */
    const g = cur.gather;
    const sv = Math.max(0.0001, cur.ss);
    spinA += cur.spin * dt * calm;
    if (cur.spin < 0.05) spinA += (Math.round(spinA / (Math.PI * 2)) * Math.PI * 2 - spinA) * k * 0.5;
    const tapPhase = (time * 0.9) % 1;
    const tap = cur.pour > 0.1 && calm ? Math.sin(tapPhase * 60) * Math.exp(-tapPhase * 10) * 0.035 * Math.min(1, cur.pour * 2) : 0;
    sachet.group.position.set(cur.sx, cur.sy + Math.sin(time * 0.9) * 0.025 * calm + tap * 0.3, cur.sz);
    sachet.group.rotation.set(cur.rx, cur.ry + spinA, cur.rz + Math.sin(time * 0.6) * 0.02 * calm + tap);
    sachet.group.scale.setScalar(sv);
    sachet.group.visible = sv > 0.002;
    sachet.setTear(cur.tear, time, dt);
    /* soft film: motion bends it (inertia), spin twists it, speed makes it flutter; it empties as it pours */
    if (dt > 0) {
      const wz = (cur.rz - prev.rz) / dt, wx = (cur.rx - prev.rx) / dt, wy = (cur.ry - prev.ry) / dt, vy = (cur.sy - prev.sy) / dt, vx = (cur.sx - prev.sx) / dt;
      const tgtBend = THREE.MathUtils.clamp(-wz * 0.35 - wx * 0.5 + vy * 0.25 + tap * 9, -1.2, 1.2);
      const tgtBx = THREE.MathUtils.clamp(-vx * 0.4 + wy * 0.08, -1, 1);
      const tgtTw = THREE.MathUtils.clamp(wy * 0.12 + wz * 0.08, -1, 1);
      soft.bendV += ((tgtBend - soft.bend) * 70 - soft.bendV * 5) * dt; soft.bend += soft.bendV * dt;
      soft.bxV += ((tgtBx - soft.bx) * 60 - soft.bxV * 5) * dt; soft.bx += soft.bxV * dt;
      soft.twistV += ((tgtTw - soft.twist) * 50 - soft.twistV * 4.5) * dt; soft.twist += soft.twistV * dt;
      const speed = Math.min(1.5, Math.abs(wz) + Math.abs(wx) + Math.abs(wy) * 0.3 + Math.abs(vy) + Math.abs(vx));
      soft.wave += (speed - soft.wave) * Math.min(1, dt * 3);
      prev.rz = cur.rz; prev.rx = cur.rx; prev.ry = cur.ry; prev.sy = cur.sy; prev.sx = cur.sx;
    }
    const SU = sachetSoft;
    SU.uTime.value = time;
    SU.uBend.value = calm ? soft.bend : 0; SU.uBendX.value = calm ? soft.bx : 0; SU.uTwist.value = calm ? soft.twist : 0;
    SU.uWave.value = calm ? Math.min(1, soft.wave * 0.8 + Math.abs(tap) * 12) : 0;
    SU.uIdle.value = calm;
    SU.uEmpty.value = THREE.MathUtils.clamp(cur.mix * 1.15, 0, 1) * THREE.MathUtils.smoothstep(cur.tear, 0.5, 1);

    /* glass + water */
    glass.group.position.set(cur.gx, (1 - Math.min(1, cur.gs)) * -0.4, 0);
    glass.group.scale.setScalar(Math.min(1, 0.6 + 0.4 * Math.max(0, cur.gs)));
    glass.setFill(cur.fill);
    glass.setMix(cur.mix);
    sachet.group.updateMatrixWorld(true);
    glass.group.updateMatrixWorld(true);
    gatherT.set(cur.sx, cur.sy, cur.sz);
    localGather.copy(gatherT); glass.group.worldToLocal(localGather);
    glass.setShatter(cur.burst, cur.drift, g, localGather, time);
    const shardsOn = cur.burst > 0.0015 && g < 0.999;
    glass.group.visible = cur.gs > 0.02 || shardsOn;

    /* powder */
    mouth.copy(sachet.mouthLocal); sachet.group.localToWorld(mouth);
    mouthDir.set(0, 1, 0).applyQuaternion(sachet.group.quaternion);
    const surf = glass.surfaceY();
    const pu = powderMat.uniforms;
    pu.uMouth.value.copy(mouth); pu.uDir.value.copy(mouthDir);
    pu.uTarget.value.set(cur.gx, glass.group.position.y + surf, 0);
    pu.uRad.value = glass.innerRadius(surf);
    pu.uPour.value = cur.pour; pu.uTime.value = time;
    powder.visible = cur.pour > 0.02;

    /* water surface: rings spread from where the powder lands */
    const impactX = THREE.MathUtils.clamp((mouth.x - cur.gx) * 0.35, -0.15, 0.15), impactZ = THREE.MathUtils.clamp(mouth.z * 0.35, -0.15, 0.15);
    glass.setRipple(time, impactX, impactZ, Math.min(1, cur.pour * 1.4), 0.3 + cur.fizz * 0.4);

    const iu = innerMat.uniforms;
    iu.uTime.value = time; iu.uTop.value = surf;
    iu.uCloud.value = Math.sin(Math.PI * Math.min(1, cur.mix)) * Math.min(1, cur.pour * 3 + 0.4);
    iu.uFizz.value = cur.fizz; iu.uImpact.value.set(impactX, impactZ);
    inner.visible = glass.waterGroup.visible && (iu.uCloud.value > 0.01 || cur.fizz > 0.01);

    /* burst */
    const b = cur.burst;
    const on = b > 0.002 && g < 0.999;
    drops.visible = on;
    if (on) {
      const e = 1 - Math.pow(1 - Math.min(1, b), 2.2);
      const t = e * 0.9 + cur.drift * 0.1;
      const tg = Math.min(t, 0.9);
      const gE = g * g * (3 - 2 * g);
      const speedK = Math.max(0, 1 - b) * Math.min(1, b * 6);
      for (let i = 0; i < ND; i++) {
        const d = D[i];
        tmpV.copy(d.home).addScaledVector(d.vel, t);
        tmpV.y -= 0.6 * tg * tg;
        tmpV.y += Math.sin(time * 0.7 + d.ph) * 0.05 * e;
        tmpV.x += cur.gx;
        tmpV.lerp(gatherT, gE);
        vel.copy(d.vel); vel.y -= 1.2 * tg;
        const sz = d.size * (0.35 + 0.65 * Math.min(1, b * 4)) * (1 - gE);
        const wob = 1 + Math.sin(time * d.wob + d.ph) * 0.12 * (1 - speedK);
        q.setFromUnitVectors(up, vel.normalize());
        s3.set(sz * wob, (sz * (1 + speedK * 1.8)) / wob, sz * wob);
        m4.compose(tmpV, q, s3);
        drops.setMatrixAt(i, m4);
      }
      drops.instanceMatrix.needsUpdate = true;
    }
    const su = sparkMat.uniforms;
    sparks.visible = b > 0.002;
    su.uB.value = b; su.uDrift.value = cur.drift; su.uG.value = g; su.uTime.value = time;
    su.uOrigin.value.set(cur.gx, 0.45, 0); su.uTarget.value.copy(gatherT);
    waveMat.uniforms.uB.value = b;
    wave.visible = b > 0.002 && b < 0.7;
    wave.position.set(cur.gx, 0.45, 0);
    wave.quaternion.copy(camera.quaternion);
    const mu = mistMat.uniforms;
    mist.visible = b > 0.002 && g < 0.999;
    mu.uB.value = b; mu.uDrift.value = cur.drift; mu.uG.value = g; mu.uTime.value = time;
    mu.uOrigin.value.set(cur.gx, 0.45, 0); mu.uTarget.value.copy(gatherT);
    const stU = streakMat.uniforms;
    const flow = THREE.MathUtils.smoothstep(b, 0.75, 1) * (1 - g);
    streaks.visible = b > 0.002 && g < 0.999;
    stU.uB.value = b; stU.uFlow.value = flow; stU.uG.value = g; stU.uTime.value = time;
    stU.uOrigin.value.set(cur.gx, 0.45, 0);
    const flash = b > 0.002 && b < 0.9 ? Math.exp(-Math.pow((b - 0.16) / 0.12, 2)) * 0.38 : 0;

    /* hotspot + focal spotlight, projected to the screen */
    const ai = nearestIndex(tgt);
    const near = 1 - Math.min(1, Math.abs(tgt._t - (tgt._t > 0.5 ? 1 : 0)) * 3.2);
    const hot = anchors[ai] && anchors[ai].hot;
    let fx = 0.5, fy = 0.5, fAmt = 0;
    const hp = hot ? hotPoint(hot.t, proj) : null;
    if (hp) {
      hp.project(camera);
      fx = hp.x * 0.5 + 0.5; fy = hp.y * 0.5 + 0.5;
      fAmt = hp.z < 1 ? near : 0;
      hud.hotspot(fx * W, (1 - fy) * H, fAmt, hot.label, hot.side);
    } else hud.hotspot(0, 0, 0);
    hud.update(y, ai, tgt._i, tgt._t);

    /* environment */
    photoF += (tgt._pf - photoF) * (tgt._pa === photoPair[0] && tgt._pb === photoPair[1] ? k : 1);
    photoPair[0] = tgt._pa; photoPair[1] = tgt._pb;
    const photoAmt = backdrop.setPhoto(tgt._pa, tgt._pb, photoF, isMobile() ? photos.m : photos.d);
    const mood = backdrop.setMood(cur.mood);
    const bu = backdrop.mat.uniforms;
    bu.uTime.value = time; bu.uPan.value = camT; bu.uFlash.value = flash;
    bu.uFocus.value.lerp(focusV.set(fx, fy), 0.08); bu.uFocusAmt.value += (fAmt - bu.uFocusAmt.value) * 0.08;
    tmpV.set(cur.lookX, 0, 0).project(camera); bu.uHorizon.value = THREE.MathUtils.clamp(tmpV.y * 0.5 + 0.5, -0.5, 1.5);
    rim.intensity = 6 + flash * 80;
    bu.uWater.value = Math.min(1, cur.gs) * (1 - Math.min(1, b * 3)) * (1 - photoAmt);
    bu.uWaterCol.value.copy(cClear).lerp(cAmber, cur.mix);
    bu.uEnergy.value = Math.min(1, b * 2) * (1 - g) * (1 - photoAmt * 0.5);
    bu.uLive.value = calm ? 1 : 0.3;

    const fu = floor.mat.uniforms;
    const stage = Math.max(cur.gs, Math.min(1, b * 4) * (1 - g));
    fu.uAmt.value = Math.max(stage, 0.35) * (1 - photoAmt);
    fu.uTime.value = time; fu.uFlash.value = flash;
    fu.uGlass.value.set(cur.gx, 0, GLASS.r0 + 0.04, Math.min(1, cur.gs) * (glass.glass.visible ? 1 : 0));
    fu.uSachet.value.set(cur.sx, cur.sz, Math.max(0, cur.sy - 0.6 * sv), sachet.group.visible ? Math.min(1, sv) : 0);
    cCaus.copy(cClear).lerp(cAmber, cur.mix);
    fu.uCaus.value.copy(cCaus); fu.uCausAmt.value = 0.26 * (1 - cur.mix * 0.4);
    fu.uBeam.value.copy(mood.beam); fu.uRipple.value = cur.pour;

    const du = dust.mat.uniforms;
    du.uTime.value = time; du.uFocusD.value = camD; du.uCenter.value.copy(target); du.uCol.value.copy(mood.beam);
    du.uAmt.value = 1 - photoAmt * 0.6;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  const schedule = () => requestAnimationFrame(computeAnchors);
  addEventListener('load', schedule);
  if (document.fonts) document.fonts.ready.then(schedule);
  setTimeout(schedule, 1200);
  new ResizeObserver(schedule).observe(document.body);
  requestAnimationFrame(frame);
  return { scene, camera, sachet, glass, cur };
}

/* ------------------------------------------------------------------ no-WebGL: still drive the HUD */
if (!api) {
  computeAnchors();
  const tick = (now) => {
    if (lenis) lenis.raf(now);
    const y = lenis ? lenis.animatedScroll : scrollY;
    const p = poseAt(y);
    hud.update(y, nearestIndex(p), p._i, p._t);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  addEventListener('resize', computeAnchors);
}
window.chapters.api = api;
window.chapters.anchors = () => anchors;

/* ------------------------------------------------------------------ loader, form, anchors */
const loaderEl = document.getElementById('loader');
if (loaderEl) { loaderEl.classList.add('done'); setTimeout(() => loaderEl.remove(), 900); }
root.classList.add('ready');

const form = document.getElementById('join-form');
if (form) form.addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = form.querySelector('.form-msg');
  if (msg) msg.textContent = 'You’re on the list. (Demo only: nothing was sent.)';
  form.reset();
});

document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a || window.chapters.snap) return;
  const el = document.querySelector(a.getAttribute('href'));
  if (!el) return;
  e.preventDefault();
  lenis ? lenis.scrollTo(el, { duration: 1.6 }) : el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
});

if (!location.hash) { lenis ? lenis.scrollTo(0, { immediate: true, force: true }) : scrollTo(0, 0); }
