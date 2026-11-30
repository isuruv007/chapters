/* CHAPTERS — the one shared product module.
   Sachet: laminated film pouch — pillow shape with powder lumps, knurled crimp seals with zig-zag cut
   edges, film crinkle normal map, matte print with spot-gloss wordmark and metallic stripe, foil inside,
   a ragged tear line, a strip that flutters off (damped spring) and a mouth that opens (morph target).
   Glass: thin reflective shell with Fresnel rim and condensation droplets (normal + roughness maps);
   the WATER is the transmissive body, with a separate rippling surface (impact waves + meniscus).
   Everything is code-built: no downloaded models. Units: the glass is 1.0 tall. */
import * as THREE from 'three';

export const COLA = {
  id: 'cola', name: 'Cola',
  accent: '#ff3d1f', accentInk: '#140504',
  ink: '#f3eee8', foil: '#151213',
  powder: '#c9a07a',
  water: '#e6f3ff', liquid: '#a8390f', liquidTint: '#ffb48a', foam: '#d9b394',
};

export const SACHET = { w: 0.62, h: 1.2, seal: 0.075, side: 0.024, depth: 0.05, tearFromTop: 0.115 };
export const GLASS = { r0: 0.29, r1: 0.37, H: 1.0, wall: 0.024, base: 0.075 };

const TAU = Math.PI * 2;
const rand = mulberry(7);
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ value noise */
function makeNoise(seed) {
  const N = 256, perm = new Uint8Array(N * 2), val = new Float32Array(N);
  const r = mulberry(seed);
  for (let i = 0; i < N; i++) { perm[i] = i; val[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < N; i++) perm[i + N] = perm[i];
  const h = (x, y) => val[perm[(perm[x & 255] + (y & 255)) & 511]];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
const noise = makeNoise(11);
const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };

/* heightfield → tangent-space normal map canvas */
function normalCanvas(hf, W, H, strength, wrapX = false) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); const img = g.createImageData(W, H); const d = img.data;
  const at = (x, y) => { x = wrapX ? (x + W) % W : Math.min(W - 1, Math.max(0, x)); y = Math.min(H - 1, Math.max(0, y)); return hf[y * W + x]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * W + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/* ------------------------------------------------------------------ label canvases */
const CW = 1024;
const CH = Math.round(CW * SACHET.h / SACHET.w);
const px = (v) => (v / SACHET.h) * CH;
const TEAR_Y = px(SACHET.tearFromTop);

export const WORD_FONT = (S) => `900 extra-condensed ${S}px Archivo, "Archivo Black", Impact, sans-serif`;
function fitWordmark(ctx, text, length, maxCap) {
  ctx.font = WORD_FONT(100);
  const m = ctx.measureText(text).width;
  const S = maxCap / 0.72;
  const sx = Math.min(1, length / (m * S / 100));
  return { S, sx };
}

function drawFront(mode, accent) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d');
  const P = {
    color: { bg0: '#1c1819', bg1: '#0c0a0b', seal: '#2a2526', ink: COLA.ink, stripe: accent, stripeInk: '#160606', small: '#bdb5ad', dim: '#7d746d', line: 'rgba(255,255,255,.35)' },
    rough: { bg0: '#a0a0a0', bg1: '#a0a0a0', seal: '#6a6a6a', ink: '#1e1e1e', stripe: '#4a4a4a', stripeInk: '#606060', small: '#707070', dim: '#909090', line: '#909090' },
    metal: { bg0: '#262626', bg1: '#262626', seal: '#9a9a9a', ink: '#000000', stripe: '#a8a8a8', stripeInk: '#202020', small: '#202020', dim: '#262626', line: '#262626' },
  }[mode];

  const seal = px(SACHET.seal);
  const grd = g.createLinearGradient(0, 0, CW, CH);
  grd.addColorStop(0, P.bg0); grd.addColorStop(1, P.bg1);
  g.fillStyle = grd; g.fillRect(0, 0, CW, CH);
  if (mode === 'color') for (let i = 0; i < 30000; i++) { g.fillStyle = `rgba(255,255,255,${0.01 + rand() * 0.025})`; g.fillRect(rand() * CW, rand() * CH, 1.4, 1.4); }

  // seals: unprinted metallised film
  g.fillStyle = P.seal; g.fillRect(0, 0, CW, seal); g.fillRect(0, CH - seal, CW, seal);

  const margin = 56;
  const length = CH - seal * 2 - margin * 2;
  const { S, sx } = fitWordmark(g, 'CHAPTERS', length, CW * 0.42);
  const cap = 0.72 * S, base = 48 + cap;
  g.save(); g.translate(base, CH - seal - margin); g.rotate(-Math.PI / 2); g.scale(sx, 1);
  g.font = WORD_FONT(S); g.textBaseline = 'alphabetic'; g.fillStyle = P.ink; g.fillText('CHAPTERS', 0, 0);
  g.restore();

  const sx0 = base + 34, sw = 92;
  g.fillStyle = P.stripe; g.fillRect(sx0, seal, sw, CH - seal * 2);
  g.save(); g.translate(sx0 + sw * 0.68, CH - seal - margin); g.rotate(-Math.PI / 2);
  g.fillStyle = P.stripeInk; g.font = '800 46px Archivo, "Arial Black", sans-serif';
  g.fillText('COLA  ·  ELECTROLYTE DRINK MIX  ·  N°01', 0, 0);
  g.restore();

  const rx = sx0 + sw + 44, rw = CW - rx - 52;
  g.strokeStyle = P.ink; g.lineWidth = 7;
  g.beginPath(); g.arc(rx + 62, seal + 150, 58, 0, TAU); g.stroke();
  g.fillStyle = P.ink; g.font = '64px "Archivo Black", sans-serif'; g.textAlign = 'center';
  g.fillText('C.', rx + 64, seal + 173); g.textAlign = 'left';

  let y = seal + 330;
  g.fillStyle = P.ink; g.font = '800 58px Archivo, sans-serif';
  ['ELECTRO-', 'LYTE', 'DRINK MIX'].forEach((t) => { g.fillText(t, rx, y); y += 60; });
  y += 30;
  g.fillStyle = P.stripe; g.font = '62px "Archivo Black", sans-serif'; g.fillText('COLA', rx, y); y += 30;
  g.fillStyle = P.line; g.fillRect(rx, y, rw, 3); y += 70;
  g.font = '700 32px Archivo, sans-serif';
  [['SODIUM', '500 MG'], ['POTASSIUM', '200 MG'], ['MAGNESIUM', '60 MG'], ['CHLORIDE', '780 MG'], ['SUGAR', '0 G']].forEach(([k, v]) => {
    g.fillStyle = P.small; g.fillText(k, rx, y);
    g.fillStyle = P.ink; g.textAlign = 'right'; g.fillText(v, rx + rw, y); g.textAlign = 'left';
    y += 50;
  });
  g.fillStyle = P.line; g.fillRect(rx, y - 18, rw, 2);
  g.fillStyle = P.dim; g.font = '600 26px Inter, Archivo, sans-serif';
  g.fillText('1 SACHET  ·  500 ML WATER', rx, CH - seal - 140);
  g.fillText('NET WT 7 G (0.25 OZ)', rx, CH - seal - 100);
  if (mode === 'color') { g.fillStyle = P.ink; g.globalAlpha = 0.1; g.font = '160px "Archivo Black", sans-serif'; g.fillText('01', rx - 6, CH - seal - 200); g.globalAlpha = 1; }

  g.strokeStyle = P.line; g.lineWidth = 3; g.setLineDash([16, 12]);
  g.beginPath(); g.moveTo(rx - 10, TEAR_Y + 26); g.lineTo(CW, TEAR_Y + 26); g.stroke(); g.setLineDash([]);
  g.fillStyle = P.small; g.font = '700 22px Archivo, sans-serif'; g.fillText('TEAR HERE  ▸', rx, TEAR_Y + 10);
  return c;
}

function drawBack(accent) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d');
  const seal = px(SACHET.seal);
  g.fillStyle = '#121011'; g.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 22000; i++) { g.fillStyle = `rgba(255,255,255,${0.012 + rand() * 0.02})`; g.fillRect(rand() * CW, rand() * CH, 1.4, 1.4); }
  g.fillStyle = '#2a2526'; g.fillRect(0, 0, CW, seal); g.fillRect(0, CH - seal, CW, seal);
  const L = 80, R = CW - 80;
  let y = seal + 170;
  g.fillStyle = COLA.ink; g.font = '120px "Archivo Black", sans-serif'; g.fillText('CHAPTERS', L, y);
  y += 70;
  g.fillStyle = accent; g.font = '800 44px Archivo, sans-serif'; g.fillText('EVERY CHAPTER NEEDS FUEL.', L, y);
  y += 90;
  g.fillStyle = '#cfc7bf'; g.font = '500 30px Inter, sans-serif';
  ['Tear. Pour into 500 ml of cold water.', 'Stir for ten seconds. Drink.', 'Before, during or after the hard part.'].forEach((t) => { g.fillText(t, L, y); y += 46; });
  y += 50;
  const pw = R - L, ph = 640;
  g.fillStyle = '#efe9e2'; g.fillRect(L, y, pw, ph);
  g.fillStyle = '#111'; g.font = '900 54px Archivo, sans-serif'; g.fillText('Nutrition Facts', L + 30, y + 70);
  g.fillRect(L + 30, y + 92, pw - 60, 12);
  g.font = '600 28px Inter, sans-serif'; g.fillText('Serving size 1 sachet (7 g)', L + 30, y + 140);
  g.fillRect(L + 30, y + 160, pw - 60, 5);
  const rows = [['Calories', '10'], ['Total sugars', '0 g'], ['Sodium', '500 mg'], ['Chloride', '780 mg'], ['Potassium', '200 mg'], ['Magnesium', '60 mg'], ['Caffeine', '0 mg']];
  let ry = y + 210;
  rows.forEach(([k, v], i) => {
    g.font = (i === 0 ? '900 34px' : '600 30px') + ' Inter, sans-serif';
    g.fillText(k, L + 30, ry); g.textAlign = 'right'; g.fillText(v, R - 30, ry); g.textAlign = 'left';
    g.fillRect(L + 30, ry + 16, pw - 60, 2); ry += 58;
  });
  g.font = '500 22px Inter, sans-serif';
  g.fillText('Ingredients: sodium citrate, salt, potassium citrate, magnesium', L + 30, ry + 10);
  g.fillText('citrate, citric acid, natural cola flavour, caramel colour, stevia.', L + 30, ry + 40);
  y += ph + 70;
  let bx = L;
  g.fillStyle = '#efe9e2'; g.fillRect(L, y, 380, 170); g.fillStyle = '#111';
  for (let i = 0; i < 64; i++) { const w = 2 + Math.floor(rand() * 4); if (rand() > 0.42) g.fillRect(bx + 20, y + 16, w, 118); bx += w + 1.6; if (bx > L + 340) break; }
  g.font = '600 20px Inter, sans-serif'; g.fillText('5  012345  678906', L + 70, y + 158);
  g.fillStyle = '#857c75'; g.font = '500 22px Inter, sans-serif';
  g.fillText('CHAPTERS is a fictional brand.', L + 420, y + 40);
  g.fillText('Design demo — not for sale.', L + 420, y + 72);
  g.fillText('Store cool & dry. 1 sachet / day.', L + 420, y + 104);
  return c;
}

/* film relief: knurled crimp seals, crinkles near the seals, faint lumps from the powder */
function filmNormal() {
  const W = 512, H = Math.round(W * SACHET.h / SACHET.w);
  const hf = new Float32Array(W * H);
  const sealPx = (SACHET.seal / SACHET.h) * H;
  for (let y = 0; y < H; y++) {
    const inSeal = y < sealPx || y > H - sealPx;
    for (let x = 0; x < W; x++) {
      let h;
      if (inSeal) h = 0.45 * (Math.sin((x / W) * TAU * 64) + Math.sin((y / H) * TAU * 200)) ;   // knurl
      else {
        const ny = Math.min(y - sealPx, H - sealPx - y) / (H * 0.5);
        h = fbm(x / 60, y / 60, 3) * 0.35 + noise(x / 9, y / 9) * 0.05 * (1 - ny) + noise(x / 140, y / 140) * 0.3;
      }
      hf[y * W + x] = h;
    }
  }
  for (let i = 0; i < 52; i++) {                       // creases fanning out from the seals
    const top = rand() < 0.5;
    const x0 = rand() * W, y0 = top ? sealPx : H - sealPx;
    const a = (rand() - 0.5) * 1.3, len = 25 + rand() * 110, s = (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.6);
    const dx = Math.sin(a), dy = Math.cos(a) * (top ? 1 : -1);
    for (let t = 0; t < len; t++) {
      const cx = x0 + dx * t, cy = y0 + dy * t, fade = Math.sin((t / len) * Math.PI) * (1 - t / len * 0.5);
      for (let o = -4; o <= 4; o++) {
        const xx = Math.round(cx + dy * o), yy = Math.round(cy - dx * o);
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        hf[yy * W + xx] += s * 0.5 * fade * Math.exp(-(o * o) / 5);
      }
    }
  }
  return normalCanvas(hf, W, H, 2.2);
}

/* zig-zag cut edges (top/bottom) and a ragged tear line; body and strip alpha are complementary */
function alphaCanvas(part) {
  const W = 512, H = Math.round(W * SACHET.h / SACHET.w);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const tooth = 9, depth = 6;
  const tearY = (SACHET.tearFromTop / SACHET.h) * H;
  const jag = (x) => tearY + Math.sin(x * 0.11) * 1.5 + (noise(x * 0.09, 3.3) - 0.5) * 7 + (noise(x * 0.5, 7.1) - 0.5) * 3;
  g.fillStyle = '#fff';
  g.beginPath();
  if (part === 'body') {
    g.moveTo(0, jag(0));
    for (let x = 0; x <= W; x += 2) g.lineTo(x, jag(x));
    for (let x = W; x >= -tooth; x -= tooth) { g.lineTo(x, H - depth); g.lineTo(x - tooth / 2, H); }
  } else {
    g.moveTo(0, depth);
    for (let x = 0; x <= W + tooth; x += tooth) { g.lineTo(x, depth); g.lineTo(x + tooth / 2, 0); }
    for (let x = W; x >= 0; x -= 2) g.lineTo(x, jag(x));
  }
  g.closePath(); g.fill();
  return c;
}

function tex(canvas, color = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------------------------ sachet geometry */
function bulge(x, y) {
  const { w, h, seal, side, depth } = SACHET;
  const xn = Math.min(1, Math.abs(x) / (w / 2 - side));
  const yn = Math.min(1, Math.abs(y) / (h / 2 - seal));
  const bx = Math.max(0, 1 - Math.pow(xn, 3.2));
  const by = Math.max(0, 1 - Math.pow(yn, 5));
  let z = depth * Math.sqrt(bx * by);
  z *= 1 + (fbm(x * 7 + 3, y * 7 + 9, 3) - 0.5) * 0.3 + (-y / h) * 0.12;     // powder lumps, settled low
  const crease = (1 - by) * bx;
  z += 0.0035 * Math.sin(x * 46 + y * 9) * crease * (z > 0 ? 1 : 0);
  return Math.max(0.0018, z);
}

function panel(y0, y1, side, withOpen) {
  const { w, h } = SACHET;
  const yT = h / 2 - SACHET.tearFromTop;
  const segY = Math.max(6, Math.round(((y1 - y0) / h) * 170));
  const geo = new THREE.PlaneGeometry(w, y1 - y0, 72, segY);
  geo.translate(0, (y0 + y1) / 2, 0);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  const open = withOpen ? new Float32Array(p.count * 3) : null;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const z = bulge(x, y);
    p.setZ(i, z);
    uv.setXY(i, x / w + 0.5, y / h + 0.5);
    if (open) {
      const xn = Math.min(1, Math.abs(x) / (w / 2 - SACHET.side));
      const k = sstep(yT - 0.22, yT, y) * (1 - Math.pow(xn, 2.4));
      open[i * 3] = x * (1 - 0.05 * k); open[i * 3 + 1] = y + 0.008 * k; open[i * 3 + 2] = z + 0.05 * k;
    }
  }
  if (side < 0) {
    geo.rotateY(Math.PI);
    if (open) for (let i = 0; i < p.count; i++) { open[i * 3] *= -1; open[i * 3 + 2] *= -1; }
  }
  geo.computeVertexNormals();
  if (open) geo.morphAttributes.position = [new THREE.BufferAttribute(open, 3)];
  return geo;
}

/* Soft film: the pouch bends, twists, flutters and empties in the vertex shader. All pouch materials
   share one set of physics uniforms (driven by a spring system in main.js); `off` maps a mesh's local
   coordinates back to sachet space (the tear strip is offset to its pivot). */
const SOFT = {
  uBend: { value: 0 }, uBendX: { value: 0 }, uTwist: { value: 0 }, uWave: { value: 0 }, uIdle: { value: 1 }, uEmpty: { value: 0 }, uTime: { value: 0 },
};
function soften(mat, off = [0, 0]) {
  const uOff = { value: new THREE.Vector2(off[0], off[1]) };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SOFT, { uOff });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uBend, uBendX, uTwist, uWave, uIdle, uEmpty, uTime; uniform vec2 uOff;`)
      .replace('#include <project_vertex>', `{
        vec2 sp = transformed.xy + uOff;
        float yn = sp.y / 0.6;
        float xn = sp.x / 0.31;
        // powder runs toward the mouth while pouring: the closed end goes slack and thin
        transformed.z *= 1.0 - uEmpty * smoothstep(0.25, -0.9, yn) * 0.72;
        transformed.z += uEmpty * smoothstep(0.1, -0.95, yn) * sin(sp.x * 38.0 + yn * 9.0) * 0.004;
        // flexible film: bend along the length and across, plus a travelling flutter wave
        float z = uBend * (yn * yn - 0.35) * 0.1 + uBendX * (xn * xn - 0.3) * 0.035;
        z += uWave * sin(yn * 5.5 - uTime * 8.0 + sp.x * 5.0) * 0.011 * (0.35 + abs(yn));
        z += uIdle * sin(yn * 3.0 + uTime * 1.6 + xn) * 0.0035;
        transformed.z += z;
        float a = uTwist * yn * 0.32; float c = cos(a), s = sin(a);
        float nx = sp.x * c - transformed.z * s; float nz = sp.x * s + transformed.z * c;
        transformed.x = nx - uOff.x; transformed.z = nz;
      }
      #include <project_vertex>`);
  };
  mat.customProgramCacheKey = () => 'soft';
  return mat;
}
export const sachetSoft = SOFT;

export function createSachet({ accent = COLA.accent } = {}) {
  const normal = tex(filmNormal(), false);
  const aBody = tex(alphaCanvas('body'), false), aStrip = tex(alphaCanvas('strip'), false);
  const front = new THREE.MeshPhysicalMaterial({
    map: tex(drawFront('color', accent)),
    roughnessMap: tex(drawFront('rough', accent), false),
    metalnessMap: tex(drawFront('metal', accent), false),
    normalMap: normal, normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 1, metalness: 1, clearcoat: 0.25, clearcoatRoughness: 0.45,
    sheen: 0.3, sheenRoughness: 0.55, sheenColor: new THREE.Color('#3a3036'),
    alphaMap: aBody, alphaTest: 0.5,
  });
  const back = front.clone();
  back.map = tex(drawBack(accent)); back.roughnessMap = null; back.metalnessMap = null; back.metalness = 0.15; back.roughness = 0.48;
  const foil = new THREE.MeshStandardMaterial({ color: '#cfccca', metalness: 1, roughness: 0.28, side: THREE.BackSide, normalMap: normal, normalScale: new THREE.Vector2(1.2, 1.2), alphaMap: aBody, alphaTest: 0.5 });
  const yT0 = SACHET.h / 2 - SACHET.tearFromTop;
  [front, back, foil].forEach((m) => soften(m));
  const frontS = front.clone(); frontS.alphaMap = aStrip;
  const backS = back.clone(); backS.alphaMap = aStrip;
  const foilS = foil.clone(); foilS.alphaMap = aStrip;
  [frontS, backS, foilS].forEach((m) => soften(m, [-SACHET.w / 2, yT0]));

  const { h } = SACHET;
  const yTear = h / 2 - SACHET.tearFromTop;
  const over = 0.014;
  const group = new THREE.Group(); group.name = 'sachet';
  const mk = (geo, mat) => new THREE.Mesh(geo, mat);

  const bodyF = panel(-h / 2, yTear + over, 1, true), bodyB = panel(-h / 2, yTear + over, -1, true);
  const body = new THREE.Group();
  const bodyMeshes = [mk(bodyF, front), mk(bodyB, back), mk(bodyF, foil), mk(bodyB, foil)];
  bodyMeshes.forEach((m) => { m.updateMorphTargets(); m.morphTargetInfluences[0] = 0; body.add(m); });
  const heap = new THREE.Mesh(new THREE.PlaneGeometry(SACHET.w * 0.78, 0.07, 30, 6), new THREE.MeshStandardMaterial({ color: COLA.powder, roughness: 0.95 }));
  heap.rotation.x = -Math.PI / 2; heap.position.set(0, yTear - 0.07, 0); heap.visible = false;
  const hp = heap.geometry.attributes.position;
  for (let i = 0; i < hp.count; i++) hp.setZ(i, (noise(hp.getX(i) * 40 + 5, hp.getY(i) * 40) - 0.5) * 0.01);
  heap.geometry.computeVertexNormals();
  body.add(heap);
  group.add(body);

  const pivot = new THREE.Group();
  pivot.position.set(-SACHET.w / 2, yTear, 0);
  const stripF = panel(yTear - over, h / 2, 1, false), stripB = panel(yTear - over, h / 2, -1, false);
  [stripF, stripB].forEach((g) => g.translate(SACHET.w / 2, -yTear, 0));
  const strip = new THREE.Group();
  strip.add(mk(stripF, frontS), mk(stripB, backS), mk(stripF, foilS), mk(stripB, foilS));
  pivot.add(strip);
  group.add(pivot);

  const mouthLocal = new THREE.Vector3(0, yTear, 0);
  const notchLocal = new THREE.Vector3(SACHET.w / 2 - 0.01, yTear, 0.02);

  /* t: 0 sealed → 1 strip gone. A damped spring, kicked by how fast the tear moves, makes it flutter. */
  let flutter = 0, fv = 0, lastT = 0;
  function setTear(t, time = 0, dt = 0.016) {
    t = THREE.MathUtils.clamp(t, 0, 1);
    const dT = t - lastT; lastT = t;
    if (dt > 0) {
      fv += (-flutter * 160 - fv * 7) * dt + dT * 40;
      flutter = THREE.MathUtils.clamp(flutter + fv * dt, -0.5, 0.5);
    }
    const e = t * t;
    const wob = flutter + Math.sin(time * 13) * 0.05 * Math.sin(Math.PI * t);
    pivot.rotation.set(e * 1.3 + wob * 0.7, e * 0.6 + wob * 0.3, -t * 0.55 - e * 0.5 + wob * 0.3);
    pivot.position.set(-SACHET.w / 2 + e * 0.35, yTear + t * 0.12 + e * 0.55, e * 0.45);
    const s = 1 - THREE.MathUtils.smoothstep(t, 0.72, 1);
    pivot.scale.setScalar(Math.max(0.0001, s));
    pivot.visible = s > 0.002;
    const open = THREE.MathUtils.smoothstep(t, 0.15, 0.7);
    bodyMeshes.forEach((m) => (m.morphTargetInfluences[0] = open));
    heap.visible = open > 0.05;
  }
  setTear(0);
  return { group, body, strip: pivot, mouthLocal, notchLocal, setTear, materials: { front, back, foil } };
}

/* ------------------------------------------------------------------ glass + water */
const rAt = (y) => GLASS.r0 + (GLASS.r1 - GLASS.r0) * (y / GLASS.H);

/* condensation on the outer wall: droplet heightfield → normal map + roughness (fog between drops) */
function condensationMaps(vMin, vMax) {
  const W = 1024, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  const drop = (x, y, r, k = 1) => {
    for (const ox of [0, -W, W]) {
      if (x + ox < -r || x + ox > W + r) continue;
      const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, r);
      gr.addColorStop(0, `rgba(255,255,255,${0.9 * k})`); gr.addColorStop(0.65, `rgba(150,150,150,${0.6 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x + ox, y, r, r * 1.1, 0, 0, TAU); g.fill();
    }
  };
  const yOf = (v) => (1 - v) * H;
  for (let i = 0; i < 1100; i++) drop(rand() * W, yOf(vMin + Math.pow(rand(), 0.7) * (vMax - vMin)), 1 + Math.pow(rand(), 3.5) * 6, 0.7);
  for (let i = 0; i < 14; i++) {
    const x = rand() * W, v0 = vMin + (0.3 + rand() * 0.7) * (vMax - vMin), len = 30 + rand() * 110;
    for (let t = 0; t < len; t += 2) drop(x + Math.sin(t * 0.05) * 2, yOf(v0) + t, 1.8 + (t / len) * 1.4, 0.45);
    drop(x, yOf(v0) + len, 6 + rand() * 3, 1);
  }
  const img = g.getImageData(0, 0, W, H).data;
  const hf = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) hf[i] = img[i * 4] / 255;
  const normal = normalCanvas(hf, W, H, 2.6, true);
  const r = document.createElement('canvas'); r.width = W; r.height = H;
  const rg = r.getContext('2d'); const ri = rg.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = 1 - y / H, fog = v > vMin && v < vMax;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const val = fog ? (hf[i] > 0.12 ? 8 : 38) : 8;
      ri.data[i * 4] = ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = val; ri.data[i * 4 + 3] = 255;
    }
  }
  rg.putImageData(ri, 0, 0);
  return { normal: tex(normal, false), rough: tex(r, false) };
}

function shellMaterial(base, side, maps) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#dfe6ea', metalness: 0, roughness: 1, transparent: true, opacity: base, side, depthWrite: false,
    clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, ior: 1.5, envMapIntensity: 1.6,
  });
  if (maps) {
    m.normalMap = maps.normal; m.normalScale = new THREE.Vector2(0.45, 0.45);
    m.roughnessMap = maps.rough;
    m.clearcoatNormalMap = maps.normal; m.clearcoatNormalScale = new THREE.Vector2(0.6, 0.6);
    [maps.normal, maps.rough].forEach((t) => { t.wrapS = THREE.RepeatWrapping; });
  } else m.roughness = 0.03;
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float fres = pow(1.0 - abs(dot(normalize(geometryNormal), normalize(vViewPosition))), 2.6);
      gl_FragColor.a = clamp(gl_FragColor.a + fres * 0.7 + smoothstep(0.45, 1.0, dot(gl_FragColor.rgb, vec3(0.33))) * 0.7, 0.0, 1.0);`);
  };
  return m;
}

/* unit disk in XZ with dense rings (for the rippling surface) */
function polarDisk(rings, segs) {
  const pos = [0, 0, 0], idx = [];
  for (let r = 1; r <= rings; r++) {
    const rr = Math.pow(r / rings, 0.8);
    for (let s = 0; s < segs; s++) { const a = (s / segs) * TAU; pos.push(Math.cos(a) * rr, 0, Math.sin(a) * rr); }
  }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s);
  for (let r = 1; r < rings; r++) {
    const a0 = 1 + (r - 1) * segs, a1 = 1 + r * segs;
    for (let s = 0; s < segs; s++) { const s1 = (s + 1) % segs; idx.push(a0 + s, a0 + s1, a1 + s, a0 + s1, a1 + s1, a1 + s); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = new Float32Array(pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

export function createGlass() {
  const { H, wall, base, r0, r1 } = GLASS;
  const group = new THREE.Group(); group.name = 'glass';

  const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(r0 - 0.03, 0), new THREE.Vector2(r0 - 0.004, 0.006), new THREE.Vector2(r0, 0.03)];
  for (let i = 1; i <= 12; i++) { const y = 0.03 + (H - 0.03) * (i / 12); prof.push(new THREE.Vector2(rAt(y), y)); }
  prof.push(new THREE.Vector2(r1 - wall * 0.25, H + 0.006), new THREE.Vector2(r1 - wall * 0.75, H + 0.006), new THREE.Vector2(r1 - wall, H));
  for (let i = 12; i >= 0; i--) { const y = base + (H - base) * (i / 12); prof.push(new THREE.Vector2(rAt(y) - wall, y)); }
  prof.push(new THREE.Vector2(r0 - wall - 0.03, base - 0.004), new THREE.Vector2(0, base - 0.006));
  // LatheGeometry v = index / (n-1): the outer wall runs from point 3 (y=0.03) to point 15 (y=H)
  const n = prof.length, v0 = 3 / (n - 1), v1 = 15 / (n - 1);
  const vAtY = (y) => v0 + (v1 - v0) * ((y - 0.03) / (H - 0.03));
  const cond = condensationMaps(vAtY(0.06), vAtY(0.74));

  const glassMat = shellMaterial(0.06, THREE.FrontSide, cond);
  const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 128), glassMat);
  glass.renderOrder = 3;
  group.add(glass);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.55, ior: 1.33,
    attenuationColor: new THREE.Color(COLA.water), attenuationDistance: 6,
    envMapIntensity: 0.4, specularIntensity: 0.7,
  });
  const surfMat = waterMat.clone();
  surfMat.envMapIntensity = 1.1; surfMat.specularIntensity = 1;
  const ripple = { uTime: { value: 0 }, uImpact: { value: new THREE.Vector3() }, uAmb: { value: 0.3 }, uR: { value: 0.3 } };
  surfMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ripple);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uAmb, uR; uniform vec3 uImpact;
        float hgt(vec2 q){
          vec2 p = q * uR;
          float r = length(q);
          float ri = length(p - uImpact.xy);
          float h = uImpact.z * 0.0045 * sin(ri * 70.0 - uTime * 7.0) * exp(-ri * 7.0);
          h += uImpact.z * 0.0022 * sin(ri * 140.0 - uTime * 12.0 + 1.7) * exp(-ri * 12.0);
          h += uAmb * 0.0012 * (sin(p.x * 23.0 + uTime * 1.3) + sin(p.y * 19.0 - uTime * 1.1) + 0.5 * sin((p.x + p.y) * 31.0 + uTime * 1.9));
          h += 0.009 * pow(smoothstep(0.82, 1.0, r), 2.0);
          return h;
        }`)
      .replace('#include <beginnormal_vertex>', `
        float e_ = 0.01;
        float hx_ = (hgt(position.xz + vec2(e_, 0.0)) - hgt(position.xz - vec2(e_, 0.0))) / (2.0 * e_ * uR);
        float hz_ = (hgt(position.xz + vec2(0.0, e_)) - hgt(position.xz - vec2(0.0, e_))) / (2.0 * e_ * uR);
        vec3 objectNormal = normalize(vec3(-hx_, 1.0, -hz_));`)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position.x * uR, hgt(position.xz), position.z * uR);`);
  };
  const water = new THREE.Mesh(new THREE.BufferGeometry(), waterMat);
  water.renderOrder = 1;
  const surface = new THREE.Mesh(polarDisk(48, 128), surfMat);
  surface.renderOrder = 1; surface.frustumCulled = false;
  const waterGroup = new THREE.Group();
  waterGroup.add(water, surface);
  group.add(waterGroup);

  let fill = -1;
  const surfaceY = (f) => base + 0.002 + (H - base - 0.06) * f;
  function setFill(f) {
    f = THREE.MathUtils.clamp(f, 0.02, 1);
    if (Math.abs(f - fill) < 0.004) return;
    fill = f;
    const top = surfaceY(f), inset = 0.004;
    const pts = [new THREE.Vector2(0, base + 0.002), new THREE.Vector2(rAt(base) - wall - inset - 0.02, base + 0.002), new THREE.Vector2(rAt(base + 0.02) - wall - inset, base + 0.02)];
    for (let i = 1; i <= 10; i++) { const y = base + 0.02 + (top + 0.009 - base - 0.02) * (i / 10); pts.push(new THREE.Vector2(rAt(Math.min(y, top)) - wall - inset, y)); }
    water.geometry.dispose();
    water.geometry = new THREE.LatheGeometry(pts, 128);
    ripple.uR.value = rAt(top) - wall - inset;
    surface.position.y = top;
  }
  setFill(0.72);

  const cWater = new THREE.Color(COLA.water), cCola = new THREE.Color(COLA.liquid), cTint = new THREE.Color(COLA.liquidTint);
  function setMix(m) {
    m = THREE.MathUtils.clamp(m, 0, 1);
    for (const mat of [waterMat, surfMat]) {
      mat.attenuationColor.copy(cWater).lerp(cCola, m);
      mat.attenuationDistance = THREE.MathUtils.lerp(6, 0.34, Math.pow(m, 0.6));
      mat.color.set('#ffffff').lerp(cTint, m * 0.5);
    }
  }
  setMix(0);
  // impact point (x, z in glass space) and strength 0..1; amb = idle surface motion
  function setRipple(time, ix, iz, strength, amb = 0.3) {
    ripple.uTime.value = time; ripple.uImpact.value.set(ix, iz, strength); ripple.uAmb.value = amb;
  }

  /* shards: irregular columns of the wall cut at random heights, plus the heavy base */
  const shardMat = shellMaterial(0.14, THREE.DoubleSide, cond);
  const shards = [];
  const shardGroup = new THREE.Group(); shardGroup.visible = false;
  group.add(shardGroup);
  const cols = 11;
  let phi = rand() * 0.3;
  for (let c = 0; c < cols; c++) {
    const len = (TAU / cols) * (0.75 + rand() * 0.5);
    const cuts = [0.02];
    let y = 0.02;
    while (y < H - 0.12) { y += 0.14 + rand() * 0.26; cuts.push(Math.min(H, y)); }
    if (cuts[cuts.length - 1] < H) cuts.push(H);
    for (let k = 0; k < cuts.length - 1; k++) {
      const ya = cuts[k], yb = cuts[k + 1];
      const pts = [new THREE.Vector2(rAt(ya), ya), new THREE.Vector2(rAt((ya + yb) / 2) + 0.002, (ya + yb) / 2), new THREE.Vector2(rAt(yb), yb)];
      addShard(new THREE.LatheGeometry(pts, 5, phi, Math.min(len, TAU - phi + 0.2)));
    }
    phi += TAU / cols;
  }
  addShard(new THREE.CylinderGeometry(r0 - 0.01, r0, base, 40, 1));
  function addShard(geo) {
    geo.computeBoundingBox();
    const ctr = geo.boundingBox.getCenter(new THREE.Vector3());
    geo.translate(-ctr.x, -ctr.y, -ctr.z);
    if (geo.type === 'CylinderGeometry') ctr.y = base / 2;
    const m = new THREE.Mesh(geo, shardMat);
    m.position.copy(ctr); m.renderOrder = 3;
    shardGroup.add(m);
    const out = new THREE.Vector3(ctr.x, 0, ctr.z);
    if (out.lengthSq() < 1e-4) out.set(rand() - 0.5, 0, rand() - 0.5);
    out.normalize();
    const isBase = geo.type === 'CylinderGeometry';
    const speed = isBase ? 0.15 : 0.8 + rand() * 1.0;
    shards.push({
      mesh: m, home: ctr.clone(),
      vel: new THREE.Vector3(out.x * speed, isBase ? -2.2 : 0.6 + rand() * 1.2 - (ctr.y < 0.2 ? 0.8 : 0), out.z * speed),
      axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
      spin: (rand() - 0.5) * 9,
    });
  }

  const q = new THREE.Quaternion(), tmp = new THREE.Vector3();
  /* Slow-motion ballistics: p = home + v·t − ½g·t² (t from scroll), then weightless drift through the
     photo chapters; gather pulls every shard into `target` (glass-local) and shrinks it away. */
  function setShatter(b, drift = 0, gather = 0, target = null, time = 0) {
    const on = b > 0.0015 && gather < 0.999;
    shardGroup.visible = on;
    glass.visible = !on && (b <= 0.0015 || gather >= 0.999);
    waterGroup.visible = glass.visible;
    if (!on) return;
    const e = 1 - Math.pow(1 - THREE.MathUtils.clamp(b, 0, 1), 2.2);
    const t = e * 0.9 + drift * 0.07;
    const gE = gather * gather * (3 - 2 * gather);
    shards.forEach((s, i) => {
      tmp.copy(s.home).addScaledVector(s.vel, t);
      const tg = Math.min(t, 0.9);
      tmp.y -= 0.45 * tg * tg;
      tmp.y += Math.sin(time * 0.6 + i) * 0.03 * e;
      if (target) tmp.lerp(target, gE);
      s.mesh.position.copy(tmp);
      q.setFromAxisAngle(s.axis, s.spin * t + time * 0.15 * e);
      s.mesh.quaternion.copy(q);
      s.mesh.scale.setScalar(Math.max(0.0001, 1 - gE));
    });
  }

  return {
    group, glass, water, surface, waterGroup, shardGroup, setFill, setMix, setShatter, setRipple,
    surfaceY: () => surfaceY(fill), innerRadius: (y) => rAt(y) - wall, materials: { glassMat, waterMat, surfMat, shardMat },
  };
}
