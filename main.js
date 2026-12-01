/* CHAPTERS — home page: one WebGL scene, scroll-driven poses.
   Story: wordmark crop → sachet spins → tears open → slow-motion revolving pour into a glass of water
   → water turns cola → glass bursts into energy → run / ultra / swim / work photo chapters
   → everything gathers back into the sachet (ingredients) → the cola glass (flavour) → join. */
import * as THREE from 'three';
import { COLA, GLASS, createSachet, createGlass, sachetSoft } from './sachet3d.js';
import { createBackdrop, createFloor, createDust } from './backdrop.js';
import { createHud } from './hud.js';
import { EffectComposer } from './vendor/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/postprocessing/RenderPass.js';
import { ShaderPass } from './vendor/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from './vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/postprocessing/OutputPass.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => innerWidth < 820;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

let lenis = null;
if (!reduced && window.Lenis) lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
window.chapters = { lenis };

/* ------------------------------------------------------------------ poses */
const KEYS = ['camT', 'camY', 'camD', 'lookX', 'lookY', 'offX', 'sx', 'sy', 'sz', 'rx', 'ry', 'rz', 'ss', 'tear', 'pour', 'mix', 'gs', 'gx', 'fill', 'burst', 'drift', 'gather', 'photo', 'fizz', 'spin', 'mood', 'orbit', 'rain'];
const DEFAULT = { camT: 0, camY: 0.08, camD: 3, lookX: 0, lookY: 1.6, offX: 0, sx: 0, sy: 1.6, sz: 0, rx: 0, ry: 0, rz: 0, ss: 1, tear: 0, pour: 0, mix: 0, gs: 0, gx: 0, fill: 0.72, burst: 0, drift: 0, gather: 0, photo: 0, fizz: 0, spin: 0, mood: 0, orbit: 0, rain: 0 };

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
      Promise.all(['400 100px "Archivo Black"', 'italic 900 100px Archivo', '900 100px Archivo', '800 40px Archivo', '600 20px Inter', '500 20px Inter'].map((f) => document.fonts.load(f))),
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

  /* camera finish: bloom on highlights, slight lens fringing toward the edges, film grain, vignette */
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: lowEnd ? 0 : 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.42, 0.55, 0.78);
  composer.addPass(bloom);
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) }, uCA: { value: 0.0035 }, uGrain: { value: 0.028 }, uVig: { value: 0.32 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse; uniform float uTime, uCA, uGrain, uVig; uniform vec2 uRes; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 d = vUv - 0.5; float r2 = dot(d, d);
        vec2 o = d * uCA * r2 * 4.0;
        vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
        float g = h(vUv * uRes + fract(uTime * 7.0) * 100.0) - 0.5;
        c += g * uGrain * (0.4 + dot(c, vec3(0.33)));
        c *= 1.0 - uVig * smoothstep(0.25, 0.95, sqrt(r2) * 1.25);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  composer.addPass(lens);
  composer.addPass(new OutputPass());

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
  // bright seam that flashes as the strip re-seals the top
  const sealLine = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.018), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd2b8').multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  sealLine.position.copy(sachet.mouthLocal); sealLine.position.z = 0.045; sealLine.visible = false;
  sachet.group.add(sealLine);
  const glass = createGlass();
  scene.add(glass.group);

  const pointScale = () => (renderer.getPixelRatio() * innerHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const seeded = (n) => { const g = new THREE.BufferGeometry(); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(s, 4)); return g; };

  /* powder — modelled on frame-by-frame reference of real sachet pours:
     grains leave a pinched mouth in PULSES (the hand rocks and taps the stick), fall as a narrow column
     under real gravity in 10× slow motion (glass = 12 cm → g ≈ 82 units/s²), separate as they accelerate,
     glow when backlit, then float briefly and sink. Each grain starts where the mouth WAS when it was
     released, so the pulses visibly travel down the stream. */
  const NP = lowEnd ? 7000 : 14000;
  const ROCK_W = Math.PI * 2 * 0.75, TAP_F = 0.9;
  const powderMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uMouth: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, -1, 0) }, uPerp: { value: new THREE.Vector3() }, uSide: { value: new THREE.Vector3(1, 0, 0) },
      uRockA: { value: 0 }, uRockW: { value: ROCK_W }, uTapF: { value: TAP_F }, uSurfY: { value: 0.7 }, uCenter: { value: new THREE.Vector2() }, uRad: { value: 0.3 },
      uTime: { value: 0 }, uPour: { value: 0 }, uScale: { value: 600 }, uColor: { value: new THREE.Color(COLA.powder) }, uBack: { value: new THREE.Color('#ffc98a') },
      uSlow: { value: 0.1 }, uG: { value: 82 }, uCamPos: { value: new THREE.Vector3() }, uLightDir: { value: new THREE.Vector3(0.2, 0.5, -1).normalize() },
    },
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform vec3 uMouth, uDir, uPerp, uSide, uCamPos, uLightDir; uniform vec2 uCenter;
      uniform float uRockA, uRockW, uTapF, uSurfY, uRad, uTime, uPour, uScale, uSlow, uG;
      varying float vA; varying float vShade; varying float vGlint; varying float vSunk; varying float vBack; varying float vHaze;
      float rock(float t){ return uRockA * sin(uRockW * t); }
      float tapImp(float t){ return exp(-fract(t * uTapF) * 9.0); }
      float rate(float t){
        float r = max(sin(uRockW * t - 0.7), 0.0);
        return uPour;                                             // steady, smooth flow
      }
      void main(){
        float P = 2.4;
        float slot = floor(aSeed.w * 160.0);                         // clumps share a birth slot
        float phase = fract(slot * 0.61803 + aSeed.x * 0.018);
        float age = fract(phase + uTime / P) * P;
        float tb = uTime - age;
        float on = step(aSeed.y, rate(tb)) * step(0.02, uPour);
        vec3 start = uMouth + uPerp * (rock(tb) - rock(uTime));
        start += uSide * (aSeed.z - 0.5) * 0.045 + uDir * aSeed.x * 0.01;
        float tau = age * uSlow;
        vec3 v0 = uDir * (0.5 + aSeed.x * 0.9) + vec3(aSeed.z - 0.5, 0.0, fract(aSeed.w * 9.13) - 0.5) * 0.22;
        float h = max(start.y - uSurfY, 0.01);
        float T = (v0.y + sqrt(v0.y * v0.y + 2.0 * uG * h)) / uG;
        float tf = min(tau, T);
        vec3 pos = start + v0 * tf;
        pos.y -= 0.5 * uG * tf * tf;
        float k = tf / max(T, 1e-3);
        pos.xz += vec2(sin(uTime * 1.3 + aSeed.z * 40.0), cos(uTime * 1.1 + aSeed.y * 40.0)) * 0.005 * k;
        float sink = max(tau - T, 0.0) / 0.1;
        float sk = min(sink, 1.0);
        if (sink > 0.0) {
          vec2 rel = pos.xz - uCenter; float rl = length(rel);
          if (rl > uRad * 0.92) pos.xz = uCenter + rel / rl * uRad * 0.92;
          pos.y = uSurfY + 0.002 - sk * sk * (0.03 + aSeed.y * 0.12);
          pos.xz += (vec2(aSeed.z, aSeed.x) - 0.5) * 0.05 * sk;
        }
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float haze = step(0.86, fract(aSeed.w * 53.0));            // soft powder-dust core makes the stream read as one pour
        gl_PointSize = mix((0.0026 + aSeed.z * 0.005) * (fract(aSeed.w * 31.0) > 0.93 ? 1.8 : 1.0), 0.02 + aSeed.z * 0.03, haze) * uScale / -mv.z;
        vHaze = haze;
        vA = on * smoothstep(0.0, 0.004, tau) * (1.0 - smoothstep(0.35, 1.0, sink));
        vSunk = sk; vShade = aSeed.y;
        vGlint = step(0.9, fract(aSeed.z * 31.0 + uTime * (0.8 + aSeed.y)));
        vec3 vd = normalize(pos - uCamPos);
        vBack = pow(max(dot(vd, -uLightDir), 0.0), 3.0);           // forward scattering: backlit grains glow
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor, uBack; varying float vA; varying float vShade; varying float vGlint; varying float vSunk; varying float vBack; varying float vHaze;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = dot(d, d);
        if (r > 0.25 || vA < 0.01) discard;
        if (vHaze > 0.5) { gl_FragColor = vec4(uColor * 1.1 + uBack * vBack * 0.6, vA * 0.07 * (1.0 - r * 4.0) * (1.0 - vSunk)); return; }
        vec3 c = uColor * (0.55 + vShade * 0.7);
        c += uBack * (0.35 + vBack * 1.4) * (1.0 - vSunk);
        c = mix(c, vec3(0.32, 0.11, 0.04), vSunk * 0.85);
        c += vec3(1.0, 0.95, 0.88) * vGlint * (1.0 - vSunk) * 1.6;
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
    uniforms: { uTime: { value: 0 }, uCloud: { value: 0 }, uFizz: { value: 0 }, uTop: { value: 0.7 }, uBase: { value: GLASS.base }, uR0: { value: GLASS.r0 - GLASS.wall }, uR1: { value: GLASS.r1 - GLASS.wall }, uH: { value: GLASS.H }, uScale: { value: 600 }, uCol: { value: new THREE.Color('#4a1a0a') }, uFoam: { value: new THREE.Color(COLA.foam) }, uImpact: { value: new THREE.Vector2() }, uRaft: { value: 0 }, uPowder: { value: new THREE.Color(COLA.powder) } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uTime, uCloud, uFizz, uTop, uBase, uR0, uR1, uH, uScale, uRaft; uniform vec2 uImpact;
      varying float vA; varying float vKind; varying float vRaft;
      float rAt(float y){ return mix(uR0, uR1, y / uH); }
      void main(){
        float kind = aSeed.w < 0.45 ? 0.0 : (aSeed.w < 0.8 ? 1.0 : (aSeed.w < 0.92 ? 2.0 : 3.0));
        float h = uTop - uBase;
        vec3 pos; float size;
        if (kind < 0.5 && aSeed.x < 0.28) {     // floating raft of powder on the surface, as in the reference
          float a = aSeed.z * 6.2831; float rr = sqrt(aSeed.y) * (0.03 + 0.09 * uRaft);
          pos = vec3(uImpact.x + cos(a) * rr, uTop + 0.004, uImpact.y + sin(a) * rr * 0.9);
          size = 0.006 + fract(aSeed.w * 17.0) * 0.016;
          vA = uRaft * 0.85;
          kind = 2.0;                             // drawn like foam, tinted powder
        } else if (kind < 0.5) {                // fingers: dense coloured streams sinking from the raft, widening and curling
          float id = floor(aSeed.z * 7.0);
          float t = fract(aSeed.y + uTime * (0.045 + id * 0.004));
          float y = uTop - 0.015 - t * h * 0.96;
          float fa = id * 0.897 * 6.2831 / 7.0 + 0.4;
          vec2 off = vec2(cos(fa), sin(fa)) * (0.02 + 0.05 * fract(id * 0.37)) * (0.4 + t);
          float spread = 0.006 + t * t * 0.1 * rAt(y) * 3.0 * (0.3 + aSeed.x);
          float a = aSeed.x * 40.0 + t * 4.0 + uTime * 0.25;
          vec2 c = uImpact * (1.0 - t * 0.7) + off + vec2(sin(t * 6.0 + id), cos(t * 5.0 + id)) * 0.02 * t;
          pos = vec3(c.x + cos(a) * spread, y, c.y + sin(a) * spread);
          size = 0.012 + t * 0.08 * (0.4 + aSeed.x);
          vA = uCloud * 0.2 * sin(3.1416 * min(1.0, t * 1.4)) * (0.5 + aSeed.x);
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
        vKind = kind; vRaft = (aSeed.w < 0.45 && aSeed.x < 0.28) ? 1.0 : 0.0;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = size * uScale / -mv.z;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol, uFoam, uPowder; varying float vA; varying float vKind; varying float vRaft;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = length(d);
        if (r > 0.5 || vA < 0.004) discard;
        if (vKind < 0.5) gl_FragColor = vec4(uCol, vA * smoothstep(0.5, 0.0, r));
        else if (vKind > 1.5 && vKind < 2.5) gl_FragColor = vec4(mix(uFoam, uPowder * 0.8, vRaft), vA * smoothstep(0.5, 0.2, r));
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
  const ND = lowEnd ? 700 : 1500;
  const dropMat = new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.72, depthWrite: false, color: '#ffffff', roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1, envMapIntensity: 1.7, sheen: 0.4, sheenColor: new THREE.Color(COLA.accent) });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), dropMat, ND);
  drops.frustumCulled = false;
  const D = [];
  for (let i = 0; i < ND; i++) {
    const y = GLASS.base + Math.random() * 0.6;
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.28;
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const sp = 0.4 + Math.pow(Math.random(), 1.6) * 3.6;                  // heavy-tailed: most slow, a few fly far
    const big = Math.random() < 0.06;                                    // a handful of big blobs, the rest spray
    D.push({
      home: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      vel: new THREE.Vector3((Math.cos(a) + gauss() * 0.9) * sp, (0.3 + Math.random() * 1.5) * sp * 0.7, (Math.sin(a) + gauss() * 0.9) * sp * 0.8),
      size: big ? 0.014 + Math.random() * 0.014 : 0.002 + Math.pow(Math.random(), 3) * 0.011,
      shape: new THREE.Vector3(0.75 + Math.random() * 0.5, 0.75 + Math.random() * 0.5, 0.75 + Math.random() * 0.5),
      delay: Math.pow(Math.random(), 1.5) * 0.3,                         // released over time, not all at once
      ph: Math.random() * 6.28, wob: 4 + Math.random() * 8,
      // rain lane in camera space: x across the view, depth in front of the lens, own speed
      term: 0.09 + Math.random() * 0.11, live: false, parked: false, keep: Math.random() < 0.3,
    });
    const tone = Math.random();
    drops.setColorAt(i, new THREE.Color().setHSL(0.01 + Math.random() * 0.03, 0.85, tone < 0.08 ? 0.32 : 0.06 + Math.random() * 0.14));
  }
  drops.instanceColor.needsUpdate = true;
  scene.add(drops);

  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uB: { value: 0 }, uDrift: { value: 0 }, uG: { value: 0 }, uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3(0, 0.45, 0) }, uTarget: { value: new THREE.Vector3() }, uScale: { value: 600 }, uCol: { value: new THREE.Color(COLA.accent) }, uFade: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uB, uDrift, uG, uTime, uScale, uFade; uniform vec3 uOrigin, uTarget;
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
        vA = step(0.001, uB) * (0.22 + 0.9 * flash) * (0.4 + aSeed.w) * (1.0 - g * 0.6) * tw * uFade;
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
        float core = exp(-r * r * 18.0) * smoothstep(0.0, 0.07, uB) * (1.0 - smoothstep(0.08, 0.35, uB)) * 0.7;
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
    uniforms: { uB: { value: 0 }, uDrift: { value: 0 }, uG: { value: 0 }, uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3(0, 0.45, 0) }, uTarget: { value: new THREE.Vector3() }, uScale: { value: 600 }, uRain: { value: 0 }, uRainC: { value: new THREE.Vector3() }, uCamMat: { value: new THREE.Matrix4() }, uViewMat: { value: new THREE.Matrix4() }, uHalfH: { value: 0.3 }, uAspect: { value: 1.6 }, uFall: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uB, uDrift, uG, uTime, uScale, uRain, uHalfH, uAspect, uFall; uniform vec3 uOrigin, uTarget, uRainC; uniform mat4 uCamMat, uViewMat;
      varying float vA; varying float vLit;
      void main(){
        float th = aSeed.x * 6.2831, ph = acos(2.0 * aSeed.y - 1.0);
        vec3 dir = normalize(vec3(sin(ph) * cos(th), cos(ph) * 0.6 + 0.2, sin(ph) * sin(th)));
        float e = 1.0 - pow(1.0 - clamp(uB, 0.0, 1.0), 3.0);
        float t = e + uDrift * 0.04;
        vec3 pos = uOrigin + dir * (0.3 + aSeed.z * 3.2) * t;
        pos.y -= 0.35 * min(t, 1.0) * min(t, 1.0) * (0.3 + aSeed.w);
        pos += vec3(sin(uTime * 0.4 + aSeed.w * 50.0), sin(uTime * 0.3 + aSeed.x * 40.0), cos(uTime * 0.35 + aSeed.y * 40.0)) * 0.12 * e;
        float g = uG * uG * (3.0 - 2.0 * uG);
        // drizzle: the mist drifts down endlessly with the rain
        vec4 cp = uViewMat * vec4(pos, 1.0);
        float dep = max(-cp.z, 0.5);
        float hh = uHalfH * dep * 1.15;
        cp.y -= uFall * (0.04 + aSeed.w * 0.07);
        cp.x += uFall * 0.02;
        if (cp.y < -hh) cp.y = hh - mod(-hh - cp.y, 2.0 * hh);    // re-enters at the top only after it has fallen out
        pos = (uCamMat * cp).xyz;
        pos = mix(pos, uTarget + (aSeed.xyz - 0.5) * 0.2 * (1.0 - g), g);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.004 + aSeed.w * 0.012) * uScale / -mv.z;
        vA = step(0.001, uB) * (0.25 + 0.5 * aSeed.z) * (1.0 - g) * (1.0 - 0.88 * uRain);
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
  let last = performance.now(), time = 0, intro = 0, spinA = 0, photoF = 0, orbitA = 0, zoomPh = 0, baseFov = 35;
  const SPRING = ['sx', 'sy', 'sz', 'rx', 'ry', 'rz'];
  const PACE = { tear: 0.5, burst: 0.28, rain: 0.45, gather: 0.15 };      // units per second → tear 2 s, burst ~3.5 s, reversal ~6.7 s      // units per second → tear 2 s, burst ~3.5 s, reversal ~3.3 s
  let chaptersBusy = false;
  window.chapters.isBusy = () => chaptersBusy;
  const sv0 = Object.fromEntries(SPRING.map((k) => [k, 0]));       // spring velocities
  const prev = { rx: 0, ry: 0, rz: 0, sx: 0, sy: 0 };
  const rainP = new THREE.Vector3(), rainVel = new THREE.Vector3();
  const SP = D.map(() => new THREE.Vector3()), SV = D.map(() => new THREE.Vector3());
  let simOn = false, simT = 0, mistFall = 0;
  const vS = {};
  const faceN = new THREE.Vector3(), sideV = new THREE.Vector3(), centerV = new THREE.Vector3();
  const soft = { bend: 0, bendV: 0, bx: 0, bxV: 0, twist: 0, twistV: 0, wave: 0 };
  const photoPair = [0, 0];

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile() ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    lens.uniforms.uRes.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
    camera.aspect = w / h;
    baseFov = camera.fov = w < h ? 46 : 35;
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
    let busy = false;
    for (const key of KEYS) {
      if (PACE[key] && k < 1) {
        // story moments play at their own speed (seconds, not scroll pixels), so you see them happen
        const d = tgt[key] - cur[key], step = PACE[key] * dt;
        cur[key] += Math.abs(d) <= step ? d : Math.sign(d) * step;
        if (Math.abs(d) > 0.03) busy = true;
      } else if (SPRING.includes(key) && k < 1) {
        // near-critically damped: smooth, no wobble
        const acc = (tgt[key] - cur[key]) * 30 - sv0[key] * 10.5;
        sv0[key] += acc * dt; cur[key] += sv0[key] * dt;
      } else { cur[key] += (tgt[key] - cur[key]) * k; if (SPRING.includes(key)) sv0[key] = 0; }
    }
    chaptersBusy = busy;
    /* V = what we draw. Normally the pose; during the reversal into "Everything, in one stick" it is
       overridden by a three-act sequence driven by the paced `gather` (0→1):
       A 0–0.30  rain, mist and shards fly back and rebuild the glass of cola
       B 0.35–0.72 the sachet hangs open over the glass; powder streams UP out of the water into its
                   mouth (the pour in reverse) while the cola clears back to water
       C 0.75–0.96 the sachet turns upright, the glass sinks away, the strip flies back and seals */
    const V = Object.assign(vS, cur);
    const gq = cur.gather, ssf = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
    const REV = cur.burst > 0.5 && gq > 0.001 && gq < 0.999;
    const rA = REV ? ssf(gq, 0, 0.3) : 0, rB = REV ? ssf(gq, 0.35, 0.72) : 0, rC = REV ? ssf(gq, 0.75, 0.95) : 0;
    if (REV) {
      V.gx = 0; V.gs = 1 - ssf(gq, 0.78, 0.95); V.fill = 0.72; V.mix = 1 - rB;
      V.drift = cur.drift * (1 - rA);
      V.pour = Math.sin(Math.PI * rB);
      V.tear = 1 - ssf(gq, 0.82, 0.96);
      V.ss = 0.0001 + 0.9 * ssf(gq, 0.3, 0.42);
      V.sx = lerp(0.34, cur.sx, rC); V.sy = lerp(1.9, cur.sy, rC); V.sz = cur.sz * rC;
      V.rx = cur.rx * rC; V.ry = cur.ry; V.rz = lerp(2.55, cur.rz, rC);
      V.spin = cur.spin * rC; V.fizz = 0;
      const rc = ssf(gq, 0, 0.08) * (1 - rC);
      V.camD = lerp(cur.camD, isMobile() ? 5.6 : 4.4, rc); V.lookY = lerp(cur.lookY, 1.05, rc);
      V.lookX = cur.lookX * (1 - rc); V.offX = cur.offX * (1 - rc); V.camY = lerp(cur.camY, 0.08, rc);
    }

    intro = Math.min(1, intro + dt * 0.6);
    const ie = 1 - Math.pow(1 - intro, 3);
    const calm = reduced ? 0 : 1;

    /* camera */
    /* the pour is an endless revolving shot: the camera orbits on its own while `orbit` is on, and
       unwinds to the nearest full turn when you scroll away so it hands back to the story seamlessly */
    const ow = calm ? THREE.MathUtils.clamp(V.orbit, 0, 1) : 0;
    orbitA += dt * 0.26 * ow;
    if (ow < 0.05) orbitA += (Math.round(orbitA / (Math.PI * 2)) * Math.PI * 2 - orbitA) * Math.min(1, dt * 2.2);
    zoomPh += dt * 0.11 * ow;
    const camT = V.camT + orbitA + Math.sin(time * 0.17) * 0.04 * calm;
    // dolly-zoom breathing: the lens widens while the camera moves in by exactly the amount that keeps
    // the subject the same size — the space behind it stretches, so it feels like a push-in that never lands
    const fovNow = baseFov + ow * (4 + 4 * Math.sin(time * 0.32));
    if (Math.abs(camera.fov - fovNow) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix(); const sc = pointScale(); [powderMat, innerMat, sparkMat, dust.mat, mistMat].forEach((m) => (m.uniforms.uScale.value = sc)); }
    const dolly = Math.tan(THREE.MathUtils.degToRad(baseFov / 2)) / Math.tan(THREE.MathUtils.degToRad(fovNow / 2));
    const camD = V.camD * dolly * (1 + (1 - ie) * 0.35);
    target.set(V.lookX, V.lookY, 0);
    camera.position.set(target.x + Math.sin(camT) * camD, target.y + V.camY * camD, target.z + Math.cos(camT) * camD);
    camera.lookAt(target);
    {
      const bb = V.burst, gg = V.gather;
      const sh = calm && bb > 0.002 && bb < 0.98 && gg < 0.01 ? Math.exp(-Math.pow((bb - 0.1) / 0.09, 2)) + 0.25 * (1 - bb) * Math.min(1, bb * 10) : 0;
      if (sh > 0.002) {
        camera.position.x += Math.sin(time * 47) * 0.03 * sh; camera.position.y += Math.sin(time * 59 + 1) * 0.025 * sh;
        camera.rotateZ(Math.sin(time * 37 + 2) * 0.02 * sh);
      }
    }
    const W = innerWidth, H = innerHeight;
    if (Math.abs(V.offX) > 0.001) camera.setViewOffset(W, H, -V.offX * W, 0, W, H); else camera.clearViewOffset();
    camera.updateMatrixWorld();

    /* sachet: float, slow spin, little taps while pouring */
    const g = V.gather;
    /* reversal into "Everything, in one stick": the sachet reappears OPEN (mouth up) first, the rain and
       mist pour back into its mouth, then the torn strip flies back and seals the top with a flash */
    const sv = Math.max(0.0001, V.ss);
    const tearNow = V.tear;
    const sealFlash = V.burst > 0.5 ? Math.exp(-Math.pow((g - 0.965) / 0.025, 2)) : 0;
    spinA += V.spin * dt * calm;
    if (V.spin < 0.05) spinA += (Math.round(spinA / (Math.PI * 2)) * Math.PI * 2 - spinA) * k * 0.5;
    const tapPhase = (time * TAP_F) % 1;
    const tap = 0;
    sachet.group.position.set(V.sx, V.sy + Math.sin(time * 0.9) * 0.025 * calm * (1 - Math.min(1, V.pour * 2) * 0.7), V.sz);
    const rockA = 0;
    const rockNow = rockA * Math.sin(ROCK_W * time);
    sachet.group.rotation.set(V.rx, V.ry + spinA, V.rz + Math.sin(time * 0.6) * 0.02 * calm + tap + rockNow);
    sachet.group.scale.setScalar(sv * (1 + sealFlash * 0.035));
    sachet.group.visible = sv > 0.002;
    sachet.setTear(tearNow, time, dt);
    sealLine.material.opacity = sealFlash; sealLine.visible = sealFlash > 0.01;
    /* soft film: motion bends it (inertia), spin twists it, speed makes it flutter; it empties as it pours */
    if (dt > 0) {
      const wz = (V.rz - prev.rz) / dt, wx = (V.rx - prev.rx) / dt, wy = (V.ry - prev.ry) / dt, vy = (V.sy - prev.sy) / dt, vx = (V.sx - prev.sx) / dt;
      faceN.set(0, 0, 1).applyQuaternion(sachet.group.quaternion);
      const sag = -faceN.y * 0.55;                                    // the film droops under its own weight
      const tgtBend = THREE.MathUtils.clamp(-wz * 0.35 - wx * 0.5 + vy * 0.25 + tap * 9 + sag, -1.2, 1.2);
      const tgtBx = THREE.MathUtils.clamp(-vx * 0.4 + wy * 0.08, -1, 1);
      const tgtTw = THREE.MathUtils.clamp(wy * 0.12 + wz * 0.08, -1, 1);
      soft.bendV += ((tgtBend - soft.bend) * 70 - soft.bendV * 5) * dt; soft.bend += soft.bendV * dt;
      soft.bxV += ((tgtBx - soft.bx) * 60 - soft.bxV * 5) * dt; soft.bx += soft.bxV * dt;
      soft.twistV += ((tgtTw - soft.twist) * 50 - soft.twistV * 4.5) * dt; soft.twist += soft.twistV * dt;
      const speed = Math.min(1.5, Math.abs(wz) + Math.abs(wx) + Math.abs(wy) * 0.3 + Math.abs(vy) + Math.abs(vx));
      soft.wave += (speed - soft.wave) * Math.min(1, dt * 3);
      prev.rz = V.rz; prev.rx = V.rx; prev.ry = V.ry; prev.sy = V.sy; prev.sx = V.sx;
    }
    const SU = sachetSoft;
    SU.uTime.value = time;
    SU.uBend.value = calm ? soft.bend : 0; SU.uBendX.value = calm ? soft.bx : 0; SU.uTwist.value = calm ? soft.twist : 0;
    SU.uWave.value = calm ? Math.min(1, soft.wave * 0.8 + Math.abs(tap) * 12) : 0;
    SU.uIdle.value = calm;
    SU.uEmpty.value = THREE.MathUtils.clamp(V.mix * 1.15, 0, 1) * THREE.MathUtils.smoothstep(V.tear, 0.5, 1);

    /* glass + water */
    glass.group.position.set(V.gx, (1 - Math.min(1, V.gs)) * -0.4, 0);
    const tremble = calm && V.burst > 0.001 && V.burst < 0.12 ? (1 - V.burst / 0.12) * 0.012 : 0;
    if (tremble) { glass.group.position.x += Math.sin(time * 70) * tremble; glass.group.position.z += Math.sin(time * 83 + 1) * tremble; }
    glass.group.scale.setScalar(Math.min(1, 0.6 + 0.4 * Math.max(0, V.gs)));
    glass.setFill(V.fill);
    glass.setMix(V.mix);
    sachet.group.updateMatrixWorld(true);
    glass.group.updateMatrixWorld(true);
    // everything returns INTO the mouth, a little above it
    if (V.burst > 0.5) { gatherT.copy(sachet.mouthLocal); gatherT.y += 0.04; sachet.group.localToWorld(gatherT); }
    else gatherT.set(V.sx, V.sy, V.sz);
    localGather.copy(gatherT); glass.group.worldToLocal(localGather);
    glass.setShatter(REV ? 1 - rA : V.burst, V.drift, REV ? 0 : g, REV ? null : localGather, time);
    // once the rain starts the glass shards fall away out of frame
    const R = THREE.MathUtils.clamp(V.rain, 0, 1) * (1 - rA);
    if (R > 0.001) glass.shardGroup.children.forEach((m) => { m.position.y -= R * R * 4; m.scale.multiplyScalar(Math.max(0.0001, 1 - R)); });
    const shardsOn = REV ? rA < 0.999 : V.burst > 0.0015 && g < 0.999;
    glass.group.visible = V.gs > 0.02 || shardsOn;

    /* powder */
    mouth.copy(sachet.mouthLocal); sachet.group.localToWorld(mouth);
    mouthDir.set(0, 1, 0).applyQuaternion(sachet.group.quaternion);
    const surf = glass.surfaceY();
    const pu = powderMat.uniforms;
    pu.uMouth.value.copy(mouth); pu.uDir.value.copy(mouthDir);
    centerV.setFromMatrixPosition(sachet.group.matrixWorld);
    faceN.set(0, 0, 1).applyQuaternion(sachet.group.quaternion);
    pu.uPerp.value.copy(faceN).cross(tmpV.copy(mouth).sub(centerV));      // mouth velocity per radian of rock
    pu.uSide.value.set(1, 0, 0).applyQuaternion(sachet.group.quaternion);
    pu.uRockA.value = rockA; pu.uSurfY.value = glass.group.position.y + glass.surfaceY();
    pu.uCenter.value.set(V.gx, 0); pu.uCamPos.value.copy(camera.position);
    pu.uRad.value = glass.innerRadius(surf);
    pu.uPour.value = V.pour; pu.uTime.value = REV ? -time : time;   // reversed time: grains rise out of the water into the mouth
    powder.visible = V.pour > 0.02;

    /* water surface: rings spread from where the powder lands */
    const impactX = THREE.MathUtils.clamp(mouth.x - V.gx, -0.18, 0.18), impactZ = THREE.MathUtils.clamp(mouth.z, -0.18, 0.18);
    glass.setRipple(time, impactX, impactZ, Math.min(1, V.pour * 1.4), 0.3 + V.fizz * 0.4);

    const iu = innerMat.uniforms;
    iu.uTime.value = time; iu.uTop.value = surf;
    iu.uCloud.value = Math.sin(Math.PI * Math.min(1, V.mix)) * Math.min(1, V.pour * 3 + 0.4);
    iu.uFizz.value = V.fizz; iu.uImpact.value.set(impactX, impactZ);
    iu.uRaft.value = Math.min(1, V.pour * 2.5) * Math.pow(1 - Math.min(1, V.mix), 0.6);
    inner.visible = glass.waterGroup.visible && (iu.uCloud.value > 0.01 || V.fizz > 0.01 || iu.uRaft.value > 0.01);

    /* burst */
    const b = V.burst;
    const on = REV ? rA < 0.999 : b > 0.002 && g < 0.999;
    drops.visible = on;
    if (!on && b < 0.005) simOn = false;
    if (on) {
      /* One continuous simulation: each droplet leaves on its burst velocity, air drag bleeds the speed,
         gravity bends it into a slow fall at its own terminal velocity — the explosion BECOMES the rain.
         Only once a drop leaves the view does it re-enter at the top, so the rain never ends. */
      if (!simOn) {
        simOn = true; simT = 0;
        for (let i = 0; i < ND; i++) { const d = D[i]; SP[i].copy(d.home).setX(d.home.x + V.gx); SV[i].set(0, 0, 0); d.live = false; d.parked = false; }
      }
      simT += dt;
      const gE = REV ? 0 : g * g * (3 - 2 * g);
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), aspect = camera.aspect;
      const vInv = camera.matrixWorldInverse;
      const respawnOK = b > 0.9 || R > 0.05;
      for (let i = 0; i < ND; i++) {
        const d = D[i], P = SP[i], Vd = SV[i];
        if (!d.live && b >= d.delay) { d.live = true; Vd.copy(d.vel).multiplyScalar(1.15); }
        if (d.live) {
          const kd = 0.6 / d.term;                                  // linear drag → terminal speed d.term
          const damp = Math.exp(-kd * dt);
          Vd.multiplyScalar(damp);
          Vd.y -= 0.6 * dt; Vd.x += 0.04 * dt;                         // slow-motion gravity + a breath of wind
          P.addScaledVector(Vd, dt);
          if (respawnOK) {
            rainP.copy(P).applyMatrix4(vInv);
            const dep = -rainP.z, hh = halfH * Math.max(dep, 0.3);
            if (!d.parked && (dep < 0.8 || dep > 9 || rainP.y < -hh * 1.12 || Math.abs(rainP.x) > hh * aspect * 1.5)) {
              if (!d.keep) d.parked = true;       // only ~30% come back: a light, readable drizzle
              else {
              const nd = (d.size > 0.02 ? 3.2 : 1.8) + Math.random() * 4;
              const nh = halfH * nd;
              rainP.set((Math.random() * 2 - 1) * nh * aspect, nh * (1.08 + Math.random() * 0.15), -nd).applyMatrix4(camera.matrixWorld);
              P.copy(rainP); Vd.set(0.03, -d.term, 0);
              }
            }
          }
        }
        tmpV.copy(P).lerp(gatherT, gE);
        if (REV) { const k2 = ssf(rA, d.delay * 0.8, Math.min(1, d.delay * 0.8 + 0.75)); tmpV.lerp(rainVel.copy(d.home).setX(d.home.x + V.gx), k2); }
        vel.copy(Vd); if (vel.lengthSq() < 1e-6) vel.set(0, -1, 0);
        const spd = vel.length();
        const stretch = 1 + Math.min(2.2, spd * 0.9);
        const flight = d.live ? 1 : 0;
        const sz = d.size * flight * (d.parked && !REV ? 0 : 1) * (1 - R * 0.5) * (1 - gE * gE) * (REV ? 1 - ssf(rA, 0.75, 1) : 1);
        const wob = 1 + Math.sin(time * d.wob + d.ph) * 0.12 * (1 - R);
        q.setFromUnitVectors(up, vel.normalize());
        s3.set(sz * wob * d.shape.x, (sz * stretch * d.shape.y) / wob, sz * wob * d.shape.z);
        m4.compose(tmpV, q, s3);
        drops.setMatrixAt(i, m4);
      }
      drops.instanceMatrix.needsUpdate = true;
    }
    const su = sparkMat.uniforms;
    sparks.visible = b > 0.002 && (!REV || rA < 0.999);
    su.uB.value = b; su.uDrift.value = V.drift; su.uG.value = REV ? rA : g; su.uFade.value = 1 - 0.75 * R; su.uTime.value = time;
    su.uOrigin.value.set(V.gx, 0.45, 0); if (REV) su.uTarget.value.set(V.gx, 0.4, 0); else su.uTarget.value.copy(gatherT);
    waveMat.uniforms.uB.value = b;
    wave.visible = b > 0.002 && b < 0.7;
    wave.position.set(V.gx, 0.45, 0);
    wave.quaternion.copy(camera.quaternion);
    const mu = mistMat.uniforms;
    mist.visible = b > 0.002 && (REV ? rA < 0.999 : g < 0.999);
    mu.uB.value = b; mu.uDrift.value = V.drift; mu.uG.value = REV ? rA : g; mu.uTime.value = time; mu.uRain.value = R; mu.uRainC.value.copy(target); mu.uCamMat.value.copy(camera.matrixWorld); mu.uViewMat.value.copy(camera.matrixWorldInverse); if (b < 0.01) mistFall = 0; else if (b > 0.5) mistFall += dt; mu.uFall.value = mistFall; mu.uHalfH.value = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); mu.uAspect.value = camera.aspect;
    mu.uOrigin.value.set(V.gx, 0.45, 0); if (REV) mu.uTarget.value.set(V.gx, 0.4, 0); else mu.uTarget.value.copy(gatherT);
    const stU = streakMat.uniforms;
    const flow = THREE.MathUtils.smoothstep(b, 0.75, 1) * (1 - g) * (1 - R * 0.6);
    streaks.visible = b > 0.002 && g < 0.999 && !REV;
    stU.uB.value = b; stU.uFlow.value = flow; stU.uG.value = g; stU.uTime.value = time;
    stU.uOrigin.value.set(V.gx, 0.45, 0);
    const flash = b > 0.002 && b < 0.9 ? Math.exp(-Math.pow((b - 0.16) / 0.12, 2)) * 0.38 : 0;
    /* screen shake: a rumble as the glass gives, a hard jolt on the pop, decaying through the slow-motion */
    const shake = calm && V.burst > 0.002 && V.burst < 0.98 && g < 0.01 ? (Math.exp(-Math.pow((b - 0.1) / 0.09, 2)) * 1.0 + 0.25 * (1 - b) * Math.min(1, b * 10)) : 0;
    if (shake > 0.002) {
      const n = (f1, f2, ph) => Math.sin(time * f1 + ph) * 0.6 + Math.sin(time * f2 + ph * 2.3) * 0.4;
      root.style.setProperty('--shx', (n(53, 91, 0.3) * shake * 14).toFixed(2) + 'px');
      root.style.setProperty('--shy', (n(61, 83, 1.7) * shake * 10).toFixed(2) + 'px');
    } else if (root.style.getPropertyValue('--shx')) { root.style.removeProperty('--shx'); root.style.removeProperty('--shy'); }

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
    // the reversal plays in the studio: the photo fades out as the glass rebuilds, not only as you scroll
    const pfT = REV && tgt._pb === 0 ? Math.max(tgt._pf, ssf(gq, 0, 0.22)) : tgt._pf;
    photoF += (pfT - photoF) * (tgt._pa === photoPair[0] && tgt._pb === photoPair[1] ? k : 1);
    photoPair[0] = tgt._pa; photoPair[1] = tgt._pb;
    const photoAmt = backdrop.setPhoto(tgt._pa, tgt._pb, photoF, isMobile() ? photos.m : photos.d);
    const mood = backdrop.setMood(V.mood);
    const bu = backdrop.mat.uniforms;
    bu.uTime.value = time; bu.uPan.value = camT; bu.uFlash.value = flash;
    bu.uZoom.value = zoomPh; bu.uZoomAmt.value = ow * (1 - photoAmt);
    bu.uFocus.value.lerp(focusV.set(fx, fy), 0.08); bu.uFocusAmt.value += (fAmt - bu.uFocusAmt.value) * 0.08;
    tmpV.set(V.lookX, 0, 0).project(camera); bu.uHorizon.value = THREE.MathUtils.clamp(tmpV.y * 0.5 + 0.5, -0.5, 1.5);
    rim.intensity = 6 + flash * 80;
    bu.uWater.value = Math.min(1, V.gs) * (1 - Math.min(1, b * 3)) * (1 - photoAmt);
    bu.uWaterCol.value.copy(cClear).lerp(cAmber, V.mix);
    bu.uEnergy.value = Math.min(1, b * 2) * (1 - g) * (1 - photoAmt * 0.5);
    bu.uLive.value = calm ? 1 : 0.3;

    const fu = floor.mat.uniforms;
    const stage = Math.max(V.gs, Math.min(1, b * 4) * (1 - g));
    fu.uAmt.value = Math.max(stage, 0.35) * (1 - photoAmt);
    fu.uTime.value = time; fu.uFlash.value = flash;
    fu.uGlass.value.set(V.gx, 0, GLASS.r0 + 0.04, Math.min(1, V.gs) * (glass.glass.visible ? 1 : 0));
    fu.uSachet.value.set(V.sx, V.sz, Math.max(0, V.sy - 0.6 * sv), sachet.group.visible ? Math.min(1, sv) : 0);
    cCaus.copy(cClear).lerp(cAmber, V.mix);
    fu.uCaus.value.copy(cCaus); fu.uCausAmt.value = 0.26 * (1 - V.mix * 0.4);
    fu.uBeam.value.copy(mood.beam); fu.uRipple.value = V.pour;

    const du = dust.mat.uniforms;
    du.uTime.value = time; du.uFocusD.value = camD; du.uCenter.value.copy(target); du.uCol.value.copy(mood.beam);
    camera.getWorldDirection(du.uFwd.value); du.uFlow.value = ow;
    du.uAmt.value = 1 - photoAmt * 0.6;

    lens.uniforms.uTime.value = time;
    bloom.strength = 0.42 + flash * 1.2;
    composer.render();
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
