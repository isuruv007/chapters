/* CHAPTERS — home page: one WebGL scene, scroll-driven poses.
   Story: wordmark crop → sachet spins → tears open → slow-motion revolving pour into a glass of water
   → water turns cola → glass bursts into energy → run / ultra / swim / work photo chapters
   → everything gathers back into the sachet (ingredients) → the cola glass (flavour) → join. */
import * as THREE from 'three';
import { COLA, SACHET, GLASS, createSachet, createGlass } from './sachet3d.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => innerWidth < 820;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

let lenis = null;
if (!reduced && window.Lenis) lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
window.chapters = { lenis };

/* ------------------------------------------------------------------ poses */
const KEYS = ['camT', 'camY', 'camD', 'lookX', 'lookY', 'offX', 'sx', 'sy', 'sz', 'rx', 'ry', 'rz', 'ss', 'tear', 'pour', 'mix', 'gs', 'gx', 'fill', 'burst', 'drift', 'gather', 'photo', 'fizz', 'spin'];
const DEFAULT = { camT: 0, camY: 0.08, camD: 3, lookX: 0, lookY: 1.6, offX: 0, sx: 0, sy: 1.6, sz: 0, rx: 0, ry: 0, rz: 0, ss: 1, tear: 0, pour: 0, mix: 0, gs: 0, gx: 0, fill: 0.72, burst: 0, drift: 0, gather: 0, photo: 0, fizz: 0, spin: 0 };

const sections = [...document.querySelectorAll('[data-pose]')];
let anchors = []; // { y, d (desktop pose), m (mobile pose), el }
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
    return { y, d: pd, m: pm, el };
  });
}
const smooth = (t) => t * t * (3 - 2 * t);
function poseAt(y) {
  const set = isMobile() ? 'm' : 'd';
  if (!anchors.length) return { ...DEFAULT };
  if (y <= anchors[0].y) return { ...anchors[0][set], _i: 0, _t: 0 };
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i], b = anchors[i + 1];
    if (y <= b.y) {
      const t = smooth((y - a.y) / Math.max(1, b.y - a.y));
      const out = { _i: i, _t: t };
      for (const k of KEYS) out[k] = a[set][k] + (b[set][k] - a[set][k]) * t;
      return out;
    }
  }
  const last = anchors.length - 1;
  return { ...anchors[last][set], _i: last, _t: 0 };
}

/* ------------------------------------------------------------------ chapter rail + reveals */
const railNum = document.querySelector('.rail-num');
const railName = document.querySelector('.rail-name');
const railBar = document.querySelector('.rail-bar b');
let railIdx = -1;
function updateRail(y) {
  let best = 0, d = Infinity;
  anchors.forEach((a, i) => { const dd = Math.abs(a.y - y); if (dd < d) { d = dd; best = i; } });
  const max = Math.max(1, root.scrollHeight - innerHeight);
  if (railBar) railBar.style.transform = `scaleX(${Math.min(1, y / max)})`;
  if (best === railIdx || !anchors[best]) return;
  railIdx = best;
  const el = anchors[best].el;
  if (railNum) railNum.textContent = el.dataset.chapter || '00';
  if (railName) railName.textContent = el.dataset.title || '';
  document.querySelectorAll('.nav-links a').forEach((a) => a.classList.toggle('on', el.closest(a.getAttribute('href') || '#') !== null));
}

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
  box(1.6, 9, -6, 1, 4, '#ffffff', 3.2);    // tall key strip, front-left
  box(1.2, 7, 6.5, 0.5, 2, '#fff3ea', 1.6); // fill strip, right
  box(8, 2.2, 0, 8, 0, '#ffffff', 1.4);     // overhead
  box(3, 6, 2, 1, -7, '#ff3d1f', 1.2);      // accent rim from behind
  box(10, 1, 0, -6, 3, '#3a2a26', 1);       // floor bounce
  return env;
}

async function buildScene() {
  if (document.fonts) {
    await Promise.race([
      Promise.all(['400 100px "Archivo Black"', '900 extra-condensed 100px Archivo', '800 40px Archivo', '600 20px Inter'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile() ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.05, 120);
  scene.add(camera);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studioEnvironment(), 0.02).texture;
  scene.environmentIntensity = 1;
  scene.add(new THREE.HemisphereLight('#fff1e6', '#1a1010', 0.7));
  const key = new THREE.DirectionalLight('#fff4ea', 2.2); key.position.set(2.5, 4, 3.5); scene.add(key);
  const rim = new THREE.PointLight(COLA.accent, 6, 9, 1.6); rim.position.set(-1.8, 2.4, -1.6); scene.add(rim);
  const fillL = new THREE.PointLight('#9fb4ff', 1.6, 8, 2); fillL.position.set(2.2, 0.6, -1.8); scene.add(fillL);

  /* backdrop: studio light or photo chapters, drawn inside WebGL so the glass refracts it */
  const loader = new THREE.TextureLoader();
  const photoNames = ['run', 'ultra', 'swim', 'work'];
  const photos = { d: [], m: [] };
  const loadTex = (u) => new Promise((res) => loader.load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, () => res(null)));
  const photoReady = Promise.all(photoNames.flatMap((n) => [loadTex(`img/${n}.jpg`).then((t) => (photos.d[photoNames.indexOf(n)] = t)), loadTex(`img/${n}-m.jpg`).then((t) => (photos.m[photoNames.indexOf(n)] = t))]));
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const bgMat = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: {
      tA: { value: blank }, tB: { value: blank }, uHasA: { value: 0 }, uHasB: { value: 0 }, uF: { value: 0 },
      uAspA: { value: 1.5 }, uAspB: { value: 1.5 }, uView: { value: innerWidth / innerHeight },
      uAccent: { value: new THREE.Color(COLA.accent) }, uFlash: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 }, uPar: { value: 0 }, uSide: { value: 1 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D tA, tB; uniform float uHasA, uHasB, uF, uAspA, uAspB, uView, uFlash, uTime, uGlow, uPar, uSide;
      uniform vec3 uAccent;
      vec2 cover(vec2 uv, float aspImg){
        vec2 s = uView > aspImg ? vec2(1.0, aspImg / uView) : vec2(uView / aspImg, 1.0);
        uv = (uv - 0.5) * s * 0.94 + 0.5;
        uv.y += (uPar - 0.5) * 0.03;
        return uv;
      }
      vec3 studio(vec2 uv){
        vec2 p = uv - vec2(0.5, 0.52); p.x *= uView;
        float r = length(p);
        vec3 c = mix(vec3(0.030, 0.026, 0.026), vec3(0.008, 0.007, 0.008), smoothstep(0.0, 1.0, r));
        c += uAccent * 0.028 * uGlow * exp(-r * r * 4.0);
        c += vec3(0.012) * exp(-pow((uv.y - 0.17) * 9.0, 2.0)) * smoothstep(0.9, 0.1, abs(uv.x - 0.5));
        return c;
      }
      vec3 photo(sampler2D t, float asp, vec2 uv){
        vec3 c = texture2D(t, cover(uv, asp)).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 0.62) * 0.42;
        float side = uSide > 0.5 ? smoothstep(0.0, 0.62, uv.x) : 1.0;
        c *= mix(0.22, 1.0, side);
        c *= mix(0.45, 1.0, smoothstep(0.0, 0.38, uv.y));
        c = mix(c, c * vec3(1.08, 0.94, 0.9), 0.5);
        return c;
      }
      void main(){
        vec2 uv = vUv;
        vec3 a = uHasA > 0.5 ? photo(tA, uAspA, uv) : studio(uv);
        vec3 b = uHasB > 0.5 ? photo(tB, uAspB, uv) : studio(uv);
        vec3 c = mix(a, b, uF);
        vec2 p = uv - 0.5; p.x *= uView;
        c += uAccent * uFlash * (0.25 + 1.4 * exp(-dot(p, p) * 5.0));
        c *= 1.0 - 0.35 * smoothstep(0.45, 1.0, length(uv - 0.5) * 1.3);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
  bg.frustumCulled = false; bg.renderOrder = -10;
  scene.add(bg);

  /* product */
  const sachet = createSachet();
  scene.add(sachet.group);
  const glass = createGlass();
  scene.add(glass.group);

  /* powder stream (slow motion) */
  const NP = isMobile() ? 2600 : 4200;
  const pGeo = new THREE.BufferGeometry();
  const seeds = new Float32Array(NP * 4);
  for (let i = 0; i < NP * 4; i++) seeds[i] = Math.random();
  pGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const pointScale = () => (renderer.getPixelRatio() * innerHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const powderMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uMouth: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, -1, 0) }, uTarget: { value: new THREE.Vector3() }, uRad: { value: 0.2 }, uTime: { value: 0 }, uPour: { value: 0 }, uScale: { value: 600 }, uColor: { value: new THREE.Color(COLA.powder) } },
    vertexShader: `
      attribute vec4 aSeed; uniform vec3 uMouth, uDir, uTarget; uniform float uTime, uPour, uScale, uRad;
      varying float vA; varying float vShade;
      void main(){
        float life = fract(aSeed.w + uTime * 0.11);
        float on = step(aSeed.x, uPour) * step(0.02, uPour);
        vec3 start = uMouth + uDir * 0.02 + (aSeed.xyz - 0.5) * vec3(0.06, 0.02, 0.04);
        float ang = aSeed.y * 6.2831; float rr = sqrt(aSeed.z) * uRad * 0.55;
        vec3 end = uTarget + vec3(cos(ang) * rr, 0.0, sin(ang) * rr);
        float p = life;
        vec3 pos;
        vec3 ctrl = uMouth + uDir * 0.18;
        vec3 a = mix(start, ctrl, p); vec3 b = mix(ctrl, end, p);
        pos = mix(a, b, p);
        pos.y = mix(start.y, end.y, p * p * 0.55 + p * 0.45);
        float tw = (aSeed.y - 0.5) * 0.08 * p;
        pos.x += tw * sin(uTime * 0.7 + aSeed.z * 20.0);
        pos.z += tw * cos(uTime * 0.6 + aSeed.x * 20.0);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.0035 + aSeed.z * 0.006) * uScale / -mv.z;
        vA = on * smoothstep(0.0, 0.04, p) * (1.0 - smoothstep(0.93, 1.0, p));
        vShade = aSeed.y;
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vA; varying float vShade;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = dot(d, d);
        if (r > 0.25 || vA < 0.01) discard;
        vec3 c = uColor * (0.7 + vShade * 0.6);
        c += vec3(1.0) * pow(max(0.0, 0.25 - r) * 4.0, 6.0) * 0.6;
        gl_FragColor = vec4(c, vA * (1.0 - r * 3.0));
        #include <colorspace_fragment>
      }`,
  });
  const powder = new THREE.Points(pGeo, powderMat);
  powder.frustumCulled = false;
  scene.add(powder);

  /* dissolving swirl + fizz inside the water (glass-local) */
  const NC = 1600;
  const cGeo = new THREE.BufferGeometry();
  const cSeed = new Float32Array(NC * 4); for (let i = 0; i < cSeed.length; i++) cSeed[i] = Math.random();
  cGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NC * 3), 3));
  cGeo.setAttribute('aSeed', new THREE.BufferAttribute(cSeed, 4));
  const innerMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uCloud: { value: 0 }, uFizz: { value: 0 }, uTop: { value: 0.7 }, uBase: { value: GLASS.base }, uR0: { value: GLASS.r0 - GLASS.wall }, uR1: { value: GLASS.r1 - GLASS.wall }, uH: { value: GLASS.H }, uScale: { value: 600 }, uCol: { value: new THREE.Color('#5a2410') } },
    vertexShader: `
      attribute vec4 aSeed; uniform float uTime, uCloud, uFizz, uTop, uBase, uR0, uR1, uH, uScale;
      varying float vA; varying float vKind;
      void main(){
        float kind = step(0.62, aSeed.w);  // 0 = swirl cloud, 1 = fizz bubble
        float h = uTop - uBase;
        vec3 pos;
        if (kind < 0.5) {
          float y = uBase + h * (0.15 + 0.85 * pow(aSeed.y, 0.8));
          float rmax = mix(uR0, uR1, y / uH) * 0.92;
          float r = rmax * sqrt(aSeed.x) * (0.4 + 0.6 * uCloud);
          float a = aSeed.z * 6.2831 + uTime * (0.25 + 0.6 / (0.2 + r * 4.0));
          pos = vec3(cos(a) * r, y - (1.0 - uCloud) * 0.1, sin(a) * r);
          vA = uCloud * 0.35 * (0.4 + aSeed.x);
        } else {
          float t = fract(aSeed.y + uTime * (0.08 + aSeed.x * 0.12));
          float y = uBase + 0.01 + h * t;
          float rmax = mix(uR0, uR1, y / uH) * 0.9;
          float r = rmax * sqrt(aSeed.z);
          float a = aSeed.x * 6.2831 + sin(uTime + aSeed.z * 9.0) * 0.1;
          pos = vec3(cos(a) * r, y, sin(a) * r);
          vA = uFizz * 0.55 * smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.92, 1.0, t));
        }
        vKind = kind;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (kind > 0.5 ? (0.004 + aSeed.z * 0.008) : (0.03 + aSeed.x * 0.04)) * uScale / -mv.z;
      }`,
    fragmentShader: `
      uniform vec3 uCol; varying float vA; varying float vKind;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = length(d);
        if (r > 0.5 || vA < 0.005) discard;
        if (vKind > 0.5) {
          float ring = smoothstep(0.5, 0.36, r) * (0.35 + 0.65 * smoothstep(0.2, 0.42, r));
          gl_FragColor = vec4(vec3(1.0, 0.92, 0.86), ring * vA);
        } else {
          gl_FragColor = vec4(uCol, vA * smoothstep(0.5, 0.0, r));
        }
        #include <colorspace_fragment>
      }`,
  });
  const inner = new THREE.Points(cGeo, innerMat);
  inner.frustumCulled = false; inner.renderOrder = 3;
  glass.group.add(inner);

  /* burst: cola droplets + energy sparks + shockwave */
  const ND = isMobile() ? 220 : 380;
  const dropMat = new THREE.MeshPhysicalMaterial({ color: '#3a0f05', roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1, envMapIntensity: 1.6, sheen: 0.4, sheenColor: new THREE.Color(COLA.accent) });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), dropMat, ND);
  drops.frustumCulled = false;
  const D = [];
  for (let i = 0; i < ND; i++) {
    const y = GLASS.base + Math.random() * 0.6;
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.28;
    const home = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const dir = new THREE.Vector3(Math.cos(a) + (Math.random() - 0.5) * 0.8, 0.2 + Math.random() * 1.1, Math.sin(a) + (Math.random() - 0.5) * 0.8).normalize();
    D.push({ home, dir, dist: 0.6 + Math.pow(Math.random(), 0.7) * 3.6, size: 0.008 + Math.pow(Math.random(), 2.4) * 0.05, ph: Math.random() * 6.28, stretch: 1 + Math.random() * 1.8 });
  }
  scene.add(drops);

  const NS = 900;
  const sGeo = new THREE.BufferGeometry();
  const sSeed = new Float32Array(NS * 4); for (let i = 0; i < sSeed.length; i++) sSeed[i] = Math.random();
  sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
  sGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 4));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uB: { value: 0 }, uDrift: { value: 0 }, uG: { value: 0 }, uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3(0, 0.45, 0) }, uTarget: { value: new THREE.Vector3() }, uScale: { value: 600 }, uCol: { value: new THREE.Color(COLA.accent) } },
    vertexShader: `
      attribute vec4 aSeed; uniform float uB, uDrift, uG, uTime, uScale; uniform vec3 uOrigin, uTarget;
      varying float vA; varying float vHot;
      void main(){
        float th = aSeed.x * 6.2831, ph = acos(2.0 * aSeed.y - 1.0);
        vec3 dir = vec3(sin(ph) * cos(th), cos(ph) * 0.7 + 0.15, sin(ph) * sin(th));
        float e = 1.0 - pow(1.0 - clamp(uB, 0.0, 1.0), 4.0);
        float dist = (0.8 + aSeed.z * 4.5) * (e + uDrift * 0.25);
        vec3 pos = uOrigin + normalize(dir) * dist;
        pos += vec3(sin(uTime * 0.5 + aSeed.w * 30.0), cos(uTime * 0.4 + aSeed.x * 30.0), sin(uTime * 0.3 + aSeed.y * 30.0)) * 0.08 * e;
        float g = uG * uG * (3.0 - 2.0 * uG);
        pos = mix(pos, uTarget + (aSeed.xyz - 0.5) * 0.3 * (1.0 - g), g);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float flash = exp(-pow((uB - 0.2) / 0.22, 2.0));
        vHot = flash;
        vA = step(0.001, uB) * (0.22 + 0.9 * flash) * (0.4 + aSeed.w) * (1.0 - g * 0.6);
        gl_PointSize = (0.012 + aSeed.w * 0.03) * (1.0 + flash * 1.5) * uScale / -mv.z;
      }`,
    fragmentShader: `
      uniform vec3 uCol; varying float vA; varying float vHot;
      void main(){
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        float k = pow(1.0 - r * 2.0, 2.2);
        vec3 c = mix(uCol, vec3(1.0, 0.85, 0.6), k * (0.4 + vHot * 0.6));
        gl_FragColor = vec4(c * k, vA * k);
      }`,
  });
  const sparks = new THREE.Points(sGeo, sparkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);

  const waveMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uB: { value: 0 }, uCol: { value: new THREE.Color(COLA.accent) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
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

  /* ---------------------------------------------------------------- frame loop */
  const cur = { ...DEFAULT };
  const target = new THREE.Vector3(), mouth = new THREE.Vector3(), mouthDir = new THREE.Vector3(), tmpV = new THREE.Vector3(), gatherT = new THREE.Vector3();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let last = performance.now(), time = 0, intro = 0, lastY = 0, vel = 0, spinA = 0;

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile() ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 46 : 35;
    camera.updateProjectionMatrix();
    bgMat.uniforms.uView.value = w / h;
    bgMat.uniforms.uSide.value = w >= 820 ? 1 : 0;
    const sc = pointScale();
    powderMat.uniforms.uScale.value = sc; innerMat.uniforms.uScale.value = sc; sparkMat.uniforms.uScale.value = sc;
    computeAnchors();
  }
  addEventListener('resize', resize);
  resize();

  function setPhoto(p) {
    const set = isMobile() ? photos.m : photos.d;
    const a = Math.floor(p), b = Math.min(4, a + 1), f = p - a;
    const u = bgMat.uniforms;
    const pick = (i) => (i > 0 && set[i - 1]) || null;
    const ta = pick(a), tb = pick(b);
    u.tA.value = ta || blank; u.uHasA.value = ta ? 1 : 0; u.uAspA.value = ta ? ta.image.width / ta.image.height : 1;
    u.tB.value = tb || blank; u.uHasB.value = tb ? 1 : 0; u.uAspB.value = tb ? tb.image.width / tb.image.height : 1;
    u.uF.value = f;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    if (lenis) lenis.raf(now);
    const y = lenis ? lenis.animatedScroll : scrollY;
    vel += ((y - lastY) / Math.max(dt, 0.001) - vel) * 0.1; lastY = y;
    const tgt = poseAt(y);
    const k = reduced || window.chapters.settle ? 1 : 1 - Math.exp(-dt * 6);
    for (const key of KEYS) cur[key] += (tgt[key] - cur[key]) * k;
    intro = Math.min(1, intro + dt * 0.6);
    const ie = 1 - Math.pow(1 - intro, 3);
    updateRail(y);

    /* camera */
    const calm = reduced ? 0 : 1;
    const camT = cur.camT + Math.sin(time * 0.17) * 0.04 * calm;
    const camD = cur.camD * (1 + (1 - ie) * 0.35);
    target.set(cur.lookX, cur.lookY, 0);
    camera.position.set(target.x + Math.sin(camT) * camD, target.y + cur.camY * camD, target.z + Math.cos(camT) * camD);
    camera.lookAt(target);
    const W = innerWidth, H = innerHeight;
    if (Math.abs(cur.offX) > 0.001) camera.setViewOffset(W, H, -cur.offX * W, 0, W, H); else camera.clearViewOffset();

    /* sachet */
    const g = cur.gather;
    const sv = Math.max(0.0001, cur.ss);
    sachet.group.position.set(cur.sx, cur.sy + Math.sin(time * 0.9) * 0.025 * calm, cur.sz);
    spinA += cur.spin * dt * calm;
    if (cur.spin < 0.05) spinA += (Math.round(spinA / (Math.PI * 2)) * Math.PI * 2 - spinA) * k * 0.5;
    sachet.group.rotation.set(cur.rx, cur.ry + spinA, cur.rz + Math.sin(time * 0.6) * 0.02 * calm);
    sachet.group.scale.setScalar(sv);
    sachet.group.visible = sv > 0.002;
    sachet.setTear(cur.tear);

    /* glass */
    const gsv = Math.max(0.0001, cur.gs);
    glass.group.position.set(cur.gx, (1 - Math.min(1, cur.gs)) * -0.4, 0);
    glass.group.scale.setScalar(Math.min(1, 0.6 + 0.4 * gsv));
    glass.setFill(cur.fill);
    glass.setMix(cur.mix);
    sachet.group.updateMatrixWorld(true);
    glass.group.updateMatrixWorld(true);
    gatherT.set(cur.sx, cur.sy, cur.sz);
    const localGather = glass.group.worldToLocal(gatherT.clone());
    glass.setShatter(cur.burst, cur.drift, g, localGather, time);
    const shardsOn = cur.burst > 0.0015 && g < 0.999;
    glass.group.visible = cur.gs > 0.02 || shardsOn;

    /* powder */
    mouth.copy(sachet.mouthLocal);
    sachet.group.localToWorld(mouth);
    mouthDir.set(0, 1, 0).applyQuaternion(sachet.group.quaternion);
    const surf = glass.surfaceY();
    powderMat.uniforms.uMouth.value.copy(mouth);
    powderMat.uniforms.uDir.value.copy(mouthDir);
    powderMat.uniforms.uTarget.value.set(cur.gx, glass.group.position.y + surf, 0);
    powderMat.uniforms.uRad.value = glass.innerRadius(surf);
    powderMat.uniforms.uPour.value = cur.pour;
    powderMat.uniforms.uTime.value = time;
    powder.visible = cur.pour > 0.02;

    innerMat.uniforms.uTime.value = time;
    innerMat.uniforms.uTop.value = surf;
    innerMat.uniforms.uCloud.value = Math.sin(Math.PI * Math.min(1, cur.mix)) * Math.min(1, cur.pour * 3 + 0.3);
    innerMat.uniforms.uFizz.value = cur.fizz;
    inner.visible = glass.water.visible && (innerMat.uniforms.uCloud.value > 0.01 || cur.fizz > 0.01);

    /* burst */
    const b = cur.burst;
    const on = b > 0.002 && g < 0.999;
    drops.visible = on;
    if (on) {
      const e = 1 - Math.pow(1 - Math.min(1, b), 3);
      const gE = g * g * (3 - 2 * g);
      for (let i = 0; i < ND; i++) {
        const d = D[i];
        tmpV.copy(d.home).addScaledVector(d.dir, d.dist * (e + cur.drift * 0.3));
        tmpV.y += Math.sin(time * 0.7 + d.ph) * 0.05 * e;
        tmpV.x += cur.gx;
        tmpV.lerp(gatherT, gE);
        const sz = d.size * (0.35 + 0.65 * Math.min(1, b * 4)) * (1 - gE);
        const st = 1 + (d.stretch - 1) * Math.max(0, 1 - b) * Math.min(1, b * 6);
        q.setFromUnitVectors(up, d.dir);
        s3.set(sz, sz * st, sz);
        m4.compose(tmpV, q, s3);
        drops.setMatrixAt(i, m4);
      }
      drops.instanceMatrix.needsUpdate = true;
    }
    sparks.visible = b > 0.002;
    sparkMat.uniforms.uB.value = b; sparkMat.uniforms.uDrift.value = cur.drift; sparkMat.uniforms.uG.value = g; sparkMat.uniforms.uTime.value = time;
    sparkMat.uniforms.uOrigin.value.set(cur.gx, 0.45, 0);
    sparkMat.uniforms.uTarget.value.copy(gatherT);
    waveMat.uniforms.uB.value = b;
    wave.visible = b > 0.002 && b < 0.7;
    wave.position.set(cur.gx, 0.45, 0);
    wave.quaternion.copy(camera.quaternion);

    /* backdrop */
    setPhoto(Math.max(0, Math.min(4, cur.photo)));
    bgMat.uniforms.uFlash.value = b > 0.002 && b < 0.9 ? Math.exp(-Math.pow((b - 0.16) / 0.12, 2)) * 0.5 : 0;
    bgMat.uniforms.uPar.value = (cur.photo % 1);
    bgMat.uniforms.uTime.value = time;
    rim.intensity = 6 + bgMat.uniforms.uFlash.value * 40;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  const schedule = () => requestAnimationFrame(computeAnchors);
  addEventListener('load', schedule);
  if (document.fonts) document.fonts.ready.then(schedule);
  setTimeout(schedule, 1200);
  new ResizeObserver(schedule).observe(document.body);
  photoReady.then(() => {});
  requestAnimationFrame(frame);
  return { scene, camera, sachet, glass, cur };
}

/* ------------------------------------------------------------------ no-WebGL: still scroll the rail */
if (!api) {
  computeAnchors();
  const tick = (now) => { if (lenis) lenis.raf(now); updateRail(lenis ? lenis.animatedScroll : scrollY); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  addEventListener('resize', computeAnchors);
}
window.chapters.api = api;
window.chapters.anchors = () => anchors;

/* ------------------------------------------------------------------ loader, intro, form */
const loaderEl = document.getElementById('loader');
if (loaderEl) {
  loaderEl.classList.add('done');
  setTimeout(() => loaderEl.remove(), 900);
}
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
