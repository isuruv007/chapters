/* CHAPTERS — living environment, all inside WebGL so the water refracts it.
   - Backdrop: drifting smoke lit by two swaying light beams, tinted by a per-chapter "mood", panning with
     the camera orbit (so revolves read as real), a spotlight that follows the current focal object, and
     photo chapters with Ken Burns drift and a noise dissolve whose edge burns in the accent colour.
   - Floor: glossy dark stage with contact shadows (glass + sachet) and animated caustics thrown by the
     water (clear → white/blue, cola → amber), plus the burst flash bouncing off it.
   - Dust: depth-of-field motes floating in the light. */
import * as THREE from 'three';

export const MOODS = [
  { haze: '#3a1410', beam: '#ffb08a' }, // 0 ember (hero)
  { haze: '#151a22', beam: '#d6e4ff' }, // 1 steel (sachet)
  { haze: '#0e1d24', beam: '#bfe9ff' }, // 2 aqua (pour, clear water)
  { haze: '#2c1307', beam: '#ff9b55' }, // 3 amber (dissolve)
  { haze: '#420c06', beam: '#ff3d1f' }, // 4 red (burst)
  { haze: '#1b1716', beam: '#fff0e0' }, // 5 graphite (inside)
  { haze: '#2e0e06', beam: '#ff7a3d' }, // 6 cola
];
const MC = MOODS.map((m) => ({ haze: new THREE.Color(m.haze), beam: new THREE.Color(m.beam) }));

const NOISE = /* glsl */`
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
  float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

export function createBackdrop(accent) {
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: {
      tA: { value: blank }, tB: { value: blank }, uHasA: { value: 0 }, uHasB: { value: 0 }, uF: { value: 0 },
      uAspA: { value: 1.5 }, uAspB: { value: 1.5 }, uView: { value: 1.6 }, uTime: { value: 0 }, uPan: { value: 0 },
      uHaze: { value: new THREE.Color() }, uBeam: { value: new THREE.Color() }, uAccent: { value: new THREE.Color(accent) },
      uFlash: { value: 0 }, uFocus: { value: new THREE.Vector2(0.5, 0.5) }, uFocusAmt: { value: 0 }, uSide: { value: 1 }, uHorizon: { value: 0.3 },
      uWater: { value: 0 }, uWaterCol: { value: new THREE.Color('#bfe9ff') }, uEnergy: { value: 0 }, uLive: { value: 1 }, uZoom: { value: 0 }, uZoomAmt: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform sampler2D tA, tB; uniform float uHasA, uHasB, uF, uAspA, uAspB, uView, uTime, uPan, uFlash, uFocusAmt, uSide, uHorizon, uWater, uEnergy, uLive, uZoom, uZoomAmt;
      uniform vec3 uHaze, uBeam, uAccent, uWaterCol; uniform vec2 uFocus;
      ${NOISE}
      float beam(vec2 p, vec2 o, float ang, float w){
        vec2 d = vec2(sin(ang), -cos(ang));
        vec2 r = p - o; float along = dot(r, d); float across = abs(r.x * d.y - r.y * d.x);
        float width = w * (0.2 + along);
        return step(0.0, along) * exp(-pow(across / max(width, 1e-3), 2.0)) * exp(-along * 0.9);
      }
      // water caustics thrown onto the back wall (light through the glass)
      float wallCaustic(vec2 p, float t){
        vec2 q = p * 3.2;
        float c = 0.0;
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          q += vec2(sin(q.y * 1.7 + t * (0.7 + fi * 0.2)), cos(q.x * 1.5 - t * (0.6 + fi * 0.25))) * 0.45;
          c += abs(sin(q.x + q.y * 0.5 + t * 0.4));
        }
        c = 1.0 - c / 3.0;
        return pow(clamp(c, 0.0, 1.0), 5.0);
      }
      // drifting bokeh orbs (out-of-focus lights / bubbles) — two parallax layers of hashed cells
      float bokeh(vec2 p, float t, float rise){
        float acc = 0.0;
        for (int L = 0; L < 2; L++) {
          float sc = L == 0 ? 3.2 : 5.5;
          vec2 q = p * sc + vec2(uPan * (0.4 + float(L) * 0.5), -t * rise * (0.12 + float(L) * 0.1));
          vec2 id = floor(q), f = fract(q) - 0.5;
          float h = hash(id + float(L) * 7.0);
          if (h > 0.55) {
            vec2 o = vec2(hash(id + 1.3), hash(id + 2.7)) - 0.5;
            float r = 0.12 + 0.2 * hash(id + 4.1);
            float d = length(f - o * 0.5);
            float tw = 0.6 + 0.4 * sin(t * (0.6 + h) + h * 30.0);
            acc += (smoothstep(r, r * 0.82, d) * 0.55 + smoothstep(r, r * 0.92, d) * smoothstep(r * 0.7, r * 0.92, d) * 0.6) * tw * (L == 0 ? 1.0 : 0.6);
          }
        }
        return acc;
      }
      // light sweep: a bright diagonal band crossing the frame every few seconds
      float sweep(vec2 p, float t){
        float x = fract(t / 7.0) * 3.6 - 1.8;
        float d = (p.x + p.y * 0.45) - x;
        return exp(-d * d * 18.0) * 0.8 + exp(-d * d * 220.0) * 0.6;
      }
      // photographer strobe: a random flash somewhere, decaying in a fraction of a second
      float strobe(vec2 p, float t){
        float k = floor(t * 0.55); float ph = fract(t * 0.55);
        vec2 pos = vec2(hash(vec2(k, 1.7)) - 0.5, hash(vec2(k, 9.1)) * 0.6 - 0.1) * vec2(uView, 1.0);
        float on = step(0.45, hash(vec2(k, 4.4)));
        float env = exp(-ph * 14.0) * on;
        vec2 d = p - pos;
        float core = exp(-dot(d, d) * 30.0);
        float streak = exp(-d.y * d.y * 900.0) * exp(-abs(d.x) * 2.5);
        return env * (core * 0.9 + streak * 0.7 + 0.08);
      }
      vec3 studio(vec2 uv){
        vec2 p = uv - 0.5; p.x *= uView;
        vec2 q = p * 1.5 + vec2(uPan * 0.55, 0.0);
        float t = uTime;
        float sm = fbm(q * 1.2 + vec2(t * 0.025, t * 0.012));
        float sm2 = fbm(q * 2.6 + sm * 1.6 - vec2(t * 0.04, -t * 0.01));
        // endless push-in (Shepard zoom): three copies of the haze, each growing 4× over its life and
        // cross-fading, so the background zooms toward you forever without ever repeating visibly
        float zb = 0.0;
        if (uZoomAmt > 0.001) {
          vec3 acc = vec3(0.0);
          vec2 zc = p - vec2((uFocus.x - 0.5) * uView, uFocus.y - 0.5) * 0.6;
          for (int k = 0; k < 3; k++) {
            float f = fract(uZoom + float(k) / 3.0);
            float sc = exp2(f * 2.0);
            float w = sin(3.14159 * f); w *= w;
            vec2 zp = zc / sc + float(k) * 7.31 + vec2(uPan * 0.3, 0.0);
            float a = fbm(zp * 1.6 + t * 0.01);
            float b2 = fbm(zp * 3.4 + a * 1.6);
            acc += w * vec3(a, b2, bokeh(zp * 1.3, t, 0.0));
          }
          acc /= 1.5;
          sm = mix(sm, acc.x, uZoomAmt); sm2 = mix(sm2, acc.y, uZoomAmt); zb = acc.z;
        }
        vec3 c = mix(vec3(0.010, 0.009, 0.010), uHaze * 0.42, smoothstep(1.25, 0.0, length(p * vec2(0.8, 1.0))));
        float b1 = beam(p, vec2(-0.55 * uView * 0.5 - sin(uPan) * 0.25, 0.62), -0.38 + sin(t * 0.11) * 0.08, 0.16);
        float b2 = beam(p, vec2(0.5 * uView * 0.5 - sin(uPan) * 0.25, 0.66), 0.42 + sin(t * 0.09 + 2.0) * 0.07, 0.12);
        float haze = 0.35 + 0.9 * sm2;
        c += uBeam * (b1 * 0.10 + b2 * 0.06) * haze;
        c += uHaze * sm * 0.10;
        vec2 fd = (uv - uFocus) * vec2(uView, 1.0);
        c += uBeam * 0.07 * uFocusAmt * exp(-dot(fd, fd) * 5.0) * (0.6 + 0.6 * sm2);
        c += uBeam * 0.015 * exp(-pow((uv.y - uHorizon) * 14.0, 2.0)) * smoothstep(1.0, 0.2, abs(p.x));
        c += uBeam * (b1 * 0.12 + b2 * 0.08) * uLive;                 // stronger, more visible beams
        c += uBeam * sweep(p, t) * 0.07 * (0.5 + sm2) * uLive;
        c += mix(uBeam, vec3(1.0), 0.5) * strobe(p, t) * 0.22 * uLive;
        c += uBeam * mix(bokeh(p, t, 1.0 + uWater * 2.0), zb * 1.4, uZoomAmt) * 0.035 * uLive;
        // faint radial speed streaks flowing outward
        vec2 zc2 = p - vec2((uFocus.x - 0.5) * uView, uFocus.y - 0.5) * 0.6;
        float ang = atan(zc2.y, zc2.x);
        float streak = pow(vnoise(vec2(ang * 9.0, length(zc2) * 1.5 - uZoom * 3.0)), 6.0) * smoothstep(0.15, 0.9, length(zc2));
        c += uBeam * streak * 0.06 * uZoomAmt * uLive;
        // during the pour: rippling caustics + god rays through the water on the wall behind
        vec2 wp = p - vec2((uFocus.x - 0.5) * uView, 0.05);
        float wc = wallCaustic(wp + vec2(uPan * 0.3, 0.0), t * 0.9);
        float wmask = exp(-dot(wp * vec2(0.7, 1.1), wp * vec2(0.7, 1.1)) * 2.2);
        c += uWaterCol * wc * wmask * 0.16 * uWater;
        float rays = pow(max(0.0, sin(atan(wp.x, wp.y + 0.9) * 14.0 + t * 0.35 + sm * 3.0)), 6.0) * smoothstep(1.2, 0.0, length(wp));
        c += uWaterCol * rays * 0.03 * uWater;
        // energy afterglow: embers of the burst keep pulsing in the haze
        c += uAccent * uEnergy * (0.04 + 0.05 * sm2) * smoothstep(1.3, 0.1, length(p));
        return c;
      }
      vec2 cover(vec2 uv, float aspImg, float k){
        vec2 s = uView > aspImg ? vec2(1.0, aspImg / uView) : vec2(uView / aspImg, 1.0);
        float z = 0.9 - 0.03 * k;
        uv = (uv - 0.5) * s * z + 0.5;
        uv.x += sin(uPan) * 0.03 * s.x;
        return uv;
      }
      vec3 photo(sampler2D t, float asp, vec2 uv, float k){
        vec3 c = texture2D(t, cover(uv, asp, k)).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 0.68) * 0.5;
        float side = uSide > 0.5 ? smoothstep(0.0, 0.62, uv.x) : 1.0;
        c *= mix(0.25, 1.0, side);
        c *= mix(0.4, 1.0, smoothstep(0.0, 0.38, uv.y));
        c = mix(c, c * vec3(1.08, 0.94, 0.9), 0.5);
        c += uHaze * 0.06 * fbm(uv * 3.0 + uTime * 0.03);
        return c;
      }
      void main(){
        vec2 uv = vUv;
        float kb = fract(uTime * 0.0) + sin(uTime * 0.05) * 0.5 + 0.5;
        vec3 a = uHasA > 0.5 ? photo(tA, uAspA, uv, kb) : studio(uv);
        vec3 b = uHasB > 0.5 ? photo(tB, uAspB, uv, kb) : studio(uv);
        // noise dissolve with a burning accent edge
        float n = fbm(uv * vec2(uView, 1.0) * 2.4 + 3.0);
        float f = uF * 1.3 - 0.15;
        float m = smoothstep(n - 0.05, n + 0.05, f);
        vec3 c = mix(a, b, m);
        float edge = (1.0 - abs(m - 0.5) * 2.0);
        c += uAccent * pow(edge, 6.0) * 0.32 * step(0.002, uF) * step(uF, 0.998);
        vec2 p = uv - 0.5; p.x *= uView;
        c += uAccent * uFlash * (0.25 + 1.4 * exp(-dot(p - (uFocus - 0.5) * vec2(uView, 1.0), p - (uFocus - 0.5) * vec2(uView, 1.0)) * 4.0));
        float photoAmt = mix(uHasA, uHasB, m);
        c += uBeam * sweep(p, uTime + 2.0) * 0.05 * photoAmt * uLive;
        c += uAccent * strobe(p, uTime + 1.3) * 0.12 * photoAmt * uLive;
        c *= 1.0 - 0.38 * smoothstep(0.45, 1.0, length(uv - 0.5) * 1.3);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;

  const haze = new THREE.Color(), beam = new THREE.Color();
  function setMood(m) {
    m = THREE.MathUtils.clamp(m, 0, MC.length - 1);
    const a = Math.floor(m), b = Math.min(MC.length - 1, a + 1), f = m - a;
    haze.copy(MC[a].haze).lerp(MC[b].haze, f); beam.copy(MC[a].beam).lerp(MC[b].beam, f);
    mat.uniforms.uHaze.value.copy(haze); mat.uniforms.uBeam.value.copy(beam);
    return { haze, beam };
  }

  // direct blend between two stops: ia/ib = 0 studio, 1..4 photos; f = 0..1 (never flips through the ones between)
  function setPhoto(ia, ib, f, set) {
    const u = mat.uniforms;
    const pick = (i) => (i > 0 && set[i - 1]) || null;
    if (ia === ib) f = 0;
    const ta = pick(ia), tb = pick(ib);
    u.tA.value = ta || blank; u.uHasA.value = ta ? 1 : 0; u.uAspA.value = ta ? ta.image.width / ta.image.height : 1;
    u.tB.value = tb || blank; u.uHasB.value = tb ? 1 : 0; u.uAspB.value = tb ? tb.image.width / tb.image.height : 1;
    u.uF.value = f;
    return (ta ? 1 - f : 0) + (tb ? f : 0);
  }
  return { mesh, mat, setMood, setPhoto };
}

/* ------------------------------------------------------------------ floor */
export function createFloor(accent) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      uTime: { value: 0 }, uAmt: { value: 0 }, uGlass: { value: new THREE.Vector4(0, 0, 0.33, 0) }, uSachet: { value: new THREE.Vector4(0, 0, 1, 0) },
      uCaus: { value: new THREE.Color('#cfeaff') }, uCausAmt: { value: 0.0 }, uFlash: { value: 0 }, uAccent: { value: new THREE.Color(accent) },
      uBeam: { value: new THREE.Color('#ffffff') }, uRipple: { value: 0 },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      varying vec3 vW;
      uniform float uTime, uAmt, uCausAmt, uFlash, uRipple; uniform vec4 uGlass, uSachet; uniform vec3 uCaus, uAccent, uBeam;
      ${NOISE}
      float caustic(vec2 p, float t){
        vec2 i = p; float c = 1.0; float inten = 0.005;
        for (int n = 0; n < 4; n++) {
          float tt = t * (1.0 - (3.5 / float(n + 1)));
          i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
          c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
        }
        c /= 4.0; c = 1.17 - pow(c, 1.4);
        return pow(abs(c), 8.0);
      }
      void main(){
        vec2 xz = vW.xz;
        float r = length(xz - uGlass.xy);
        float fade = 1.0 - smoothstep(1.2, 4.2, length(xz - uGlass.xy * 0.5));
        // glossy stage: faint reflection of the beams as long streaks
        float streak = fbm(vec2(xz.x * 1.5, xz.y * 0.2) + uTime * 0.01);
        vec3 col = uBeam * 0.025 * streak;
        float alpha = 0.55 * fade;
        // contact shadow under the glass + soft penumbra
        float R = uGlass.z * uGlass.w;
        float sh = (1.0 - smoothstep(R * 0.6, R * 1.6, r)) * 0.75 + (1.0 - smoothstep(R * 1.0, R * 3.2, length((xz - uGlass.xy) * vec2(1.0, 1.4) - vec2(0.15, -0.2)))) * 0.35;
        sh *= uGlass.w;
        // caustics thrown by the water, offset away from the key light
        vec2 cc = uGlass.xy + vec2(0.22, -0.28) * uGlass.w;
        vec2 cu = (xz - cc) / max(R, 0.01);
        float disk = 1.0 - smoothstep(0.55, 1.15, length(cu * vec2(0.9, 1.25)));
        float cs = clamp(caustic(cu * 2.6 + 20.0, uTime * 0.5 + uRipple * 2.0), 0.0, 1.0);
        float focus = exp(-dot(cu, cu) * 7.0);
        vec3 caus = uCaus * (cs * 0.55 + focus * 0.22) * disk * uCausAmt * uGlass.w;
        // sachet shadow: softer and lighter the higher it floats
        float hgt = max(uSachet.z, 0.05);
        float ss = (1.0 - smoothstep(0.0, 0.25 + hgt * 0.5, length((xz - uSachet.xy) * vec2(1.0, 1.6)))) * (0.55 / (1.0 + hgt * 2.0)) * uSachet.w;
        col = col * (1.0 - sh) + caus;
        col += uAccent * uFlash * 0.6 * exp(-r * r * 0.6);
        // premultiplied-style: darken the backdrop for the stage + shadows, add light on top
        float dark = clamp(max(alpha * 0.6, max(sh, ss) * fade), 0.0, 0.92);
        gl_FragColor = vec4(col, dark * uAmt);
        gl_FragColor.rgb += caus * uAmt;
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 14, 1, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.001;
  mesh.renderOrder = -5;
  return { mesh, mat };
}

/* ------------------------------------------------------------------ dust motes */
export function createDust(count = 320) {
  const geo = new THREE.BufferGeometry();
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uFocusD: { value: 3 }, uCol: { value: new THREE.Color('#ffd9c0') }, uCenter: { value: new THREE.Vector3(0, 1, 0) }, uAmt: { value: 1 }, uFwd: { value: new THREE.Vector3(0, 0, -1) }, uFlow: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uTime, uScale, uFocusD, uFlow; uniform vec3 uCenter, uFwd;
      varying float vA; varying float vBlur;
      void main(){
        vec3 p = uCenter + (aSeed.xyz - 0.5) * vec3(7.0, 4.5, 6.0);
        p += vec3(sin(uTime * 0.07 + aSeed.w * 40.0), sin(uTime * 0.05 + aSeed.x * 30.0) * 0.6 + uTime * 0.01, cos(uTime * 0.06 + aSeed.y * 30.0)) * 0.35;
        p.y = uCenter.y - 2.0 + mod(p.y - uCenter.y + 2.0, 4.5);
        // forward flow: motes stream toward the lens (wrapping), selling a push-in that never arrives
        float fl = fract(aSeed.w * 7.13 + uTime * 0.07);
        p -= uFwd * (fl - 0.5) * 7.0 * uFlow;
        float flowFade = mix(1.0, sin(3.1416 * fl), uFlow);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        float blur = clamp(abs(d - uFocusD) / uFocusD, 0.0, 1.5);
        vBlur = blur;
        gl_PointSize = (0.006 + blur * 0.05) * (0.5 + aSeed.w) * uScale / d;
        vA = flowFade * (0.5 + 0.5 * sin(uTime * (0.5 + aSeed.z) + aSeed.w * 20.0)) / (1.0 + blur * 6.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uAmt; varying float vA; varying float vBlur;
      void main(){
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float k = mix(1.0 - r * r, smoothstep(1.0, 0.75, r) * 0.7 + 0.3 * (1.0 - r), clamp(vBlur, 0.0, 1.0));
        gl_FragColor = vec4(uCol * k, vA * k * 0.85 * uAmt);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, mat };
}
