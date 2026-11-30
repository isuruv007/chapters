/* CHAPTERS — the one shared product module: sachet (pillow pouch with crimped seals, tear strip,
   foil inside, printed matte label with gloss wordmark) and the tumbler of water it is poured into
   (thick transmissive glass, water that turns to cola, shards for the burst).
   Everything is code-built: no downloaded models. Units: the glass is 1.0 tall. */
import * as THREE from 'three';

export const COLA = {
  id: 'cola', name: 'Cola',
  accent: '#ff3d1f', accentInk: '#140504',
  ink: '#f3eee8', foil: '#151213',
  powder: '#c79a6c',
  water: '#e6f3ff', liquid: '#a8390f', liquidTint: '#ffb48a',
};

export const SACHET = { w: 0.62, h: 1.2, seal: 0.075, side: 0.024, depth: 0.048, tearFromTop: 0.115 };
export const GLASS = { r0: 0.29, r1: 0.37, H: 1.0, wall: 0.024, base: 0.075 };

const TAU = Math.PI * 2;
const rand = mulberry(7);
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ------------------------------------------------------------------ label canvases */
const CW = 1024;
const CH = Math.round(CW * SACHET.h / SACHET.w);
const px = (v) => (v / SACHET.h) * CH;          // world y-length → canvas px

export const WORD_FONT = (S) => `900 extra-condensed ${S}px Archivo, "Archivo Black", Impact, sans-serif`;
function fitWordmark(ctx, text, length, maxCap) {
  ctx.font = WORD_FONT(100);
  const m = ctx.measureText(text).width;
  let S = maxCap / 0.72;                  // cap height ≈ 0.72em
  let sx = length / (m * S / 100);        // horizontal squeeze to fit the length
  if (sx > 1) sx = 1;
  return { S, sx };
}

function drawFront(mode, accent) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d');
  const P = {
    color: { bg0: '#1b1718', bg1: '#0d0b0c', seal: '#231e1f', ink: COLA.ink, stripe: accent, stripeInk: '#160606', small: '#bdb5ad', dim: '#7d746d', line: 'rgba(255,255,255,.35)' },
    rough: { bg0: '#9a9a9a', bg1: '#9a9a9a', seal: '#b4b4b4', ink: '#262626', stripe: '#5a5a5a', stripeInk: '#5a5a5a', small: '#6a6a6a', dim: '#8a8a8a', line: '#8a8a8a' },
    bump: { bg0: '#808080', bg1: '#808080', seal: '#808080', ink: '#a6a6a6', stripe: '#8c8c8c', stripeInk: '#9a9a9a', small: '#8a8a8a', dim: '#868686', line: '#707070' },
  }[mode];

  const seal = px(SACHET.seal), tearY = px(SACHET.tearFromTop);
  const grd = g.createLinearGradient(0, 0, CW, CH);
  grd.addColorStop(0, P.bg0); grd.addColorStop(1, P.bg1);
  g.fillStyle = grd; g.fillRect(0, 0, CW, CH);

  if (mode === 'color') {               // fine print grain so the matte stock isn't flat
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = `rgba(255,255,255,${0.012 + rand() * 0.025})`;
      g.fillRect(rand() * CW, rand() * CH, 1.4, 1.4);
    }
  }

  // crimped seals (top / bottom) and side fins
  g.fillStyle = P.seal;
  g.fillRect(0, 0, CW, seal); g.fillRect(0, CH - seal, CW, seal);
  if (mode !== 'rough') {
    for (let y = 0; y < seal; y += 7) {
      g.fillStyle = mode === 'bump' ? (y / 7 % 2 ? '#5a5a5a' : '#b0b0b0') : `rgba(255,255,255,${(y / 7) % 2 ? 0.02 : 0.07})`;
      g.fillRect(0, y, CW, 3.5); g.fillRect(0, CH - seal + y, CW, 3.5);
    }
  }

  // giant block wordmark, running bottom → top along the length
  const margin = 56;
  const length = CH - seal * 2 - margin * 2;
  const { S, sx } = fitWordmark(g, 'CHAPTERS', length, CW * 0.42);
  const cap = 0.72 * S;
  const base = 48 + cap;
  g.save();
  g.translate(base, CH - seal - margin);
  g.rotate(-Math.PI / 2);
  g.scale(sx, 1);
  g.font = WORD_FONT(S);
  g.textBaseline = 'alphabetic';
  g.fillStyle = P.ink;
  g.fillText('CHAPTERS', 0, 0);
  g.restore();

  // accent stripe with vertical small caps
  const sx0 = base + 34, sw = 92;
  g.fillStyle = P.stripe;
  g.fillRect(sx0, seal, sw, CH - seal * 2);
  g.save();
  g.translate(sx0 + sw * 0.68, CH - seal - margin);
  g.rotate(-Math.PI / 2);
  g.fillStyle = P.stripeInk;
  g.font = '800 46px Archivo, "Arial Black", sans-serif';
  g.fillText('COLA  ·  ELECTROLYTE DRINK MIX  ·  N°01', 0, 0);
  g.restore();

  // right column
  const rx = sx0 + sw + 44, rw = CW - rx - 52;
  g.fillStyle = P.small;
  // monogram
  g.strokeStyle = P.ink; g.lineWidth = 7;
  g.beginPath(); g.arc(rx + 62, seal + 150, 58, 0, TAU); g.stroke();
  g.fillStyle = P.ink;
  g.font = '64px "Archivo Black", sans-serif'; g.textAlign = 'center';
  g.fillText('C.', rx + 64, seal + 173);
  g.textAlign = 'left';

  let y = seal + 330;
  g.fillStyle = P.ink;
  g.font = '800 58px Archivo, sans-serif';
  ['ELECTRO-', 'LYTE', 'DRINK MIX'].forEach((t) => { g.fillText(t, rx, y); y += 60; });
  y += 30;
  g.fillStyle = P.stripe;
  g.font = '62px "Archivo Black", sans-serif';
  g.fillText('COLA', rx, y); y += 30;
  g.fillStyle = P.line; g.fillRect(rx, y, rw, 3); y += 70;

  g.font = '700 32px Archivo, sans-serif';
  [['SODIUM', '500 MG'], ['POTASSIUM', '200 MG'], ['MAGNESIUM', '60 MG'], ['CHLORIDE', '780 MG'], ['SUGAR', '0 G']].forEach(([k, v]) => {
    g.fillStyle = P.small; g.fillText(k, rx, y);
    g.fillStyle = P.ink; g.textAlign = 'right'; g.fillText(v, rx + rw, y); g.textAlign = 'left';
    y += 50;
  });
  g.fillStyle = P.line; g.fillRect(rx, y - 18, rw, 2);

  // bottom of the right column
  g.fillStyle = P.dim;
  g.font = '600 26px Inter, Archivo, sans-serif';
  g.fillText('1 SACHET  ·  500 ML WATER', rx, CH - seal - 140);
  g.fillText('NET WT 7 G (0.25 OZ)', rx, CH - seal - 100);
  g.fillStyle = P.ink;
  g.font = '160px "Archivo Black", sans-serif';
  g.globalAlpha = mode === 'color' ? 0.1 : 1;
  if (mode !== 'bump') g.fillText('01', rx - 6, CH - seal - 200);
  g.globalAlpha = 1;

  // tear line + notch mark
  g.strokeStyle = P.line; g.lineWidth = 3; g.setLineDash([16, 12]);
  g.beginPath(); g.moveTo(rx - 10, tearY); g.lineTo(CW, tearY); g.stroke(); g.setLineDash([]);
  g.fillStyle = P.small; g.font = '700 22px Archivo, sans-serif';
  g.fillText('TEAR HERE  ▸', rx, tearY - 16);
  g.fillStyle = mode === 'color' ? '#000' : P.dim;
  g.beginPath(); g.moveTo(CW, tearY - 14); g.lineTo(CW - 18, tearY); g.lineTo(CW, tearY + 14); g.fill();
  return c;
}

function drawBack(accent) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d');
  const seal = px(SACHET.seal);
  g.fillStyle = '#121011'; g.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 20000; i++) { g.fillStyle = `rgba(255,255,255,${0.012 + rand() * 0.02})`; g.fillRect(rand() * CW, rand() * CH, 1.4, 1.4); }
  g.fillStyle = '#1f1a1b'; g.fillRect(0, 0, CW, seal); g.fillRect(0, CH - seal, CW, seal);
  for (let y = 0; y < seal; y += 7) { g.fillStyle = `rgba(255,255,255,${(y / 7) % 2 ? 0.02 : 0.07})`; g.fillRect(0, y, CW, 3.5); g.fillRect(0, CH - seal + y, CW, 3.5); }

  const L = 80, R = CW - 80;
  let y = seal + 150;
  g.fillStyle = COLA.ink; g.font = '120px "Archivo Black", sans-serif';
  g.fillText('CHAPTERS', L, y);
  y += 70;
  g.fillStyle = accent; g.font = '800 44px Archivo, sans-serif';
  g.fillText('EVERY CHAPTER NEEDS FUEL.', L, y);
  y += 90;

  g.fillStyle = '#cfc7bf'; g.font = '500 30px Inter, sans-serif';
  ['Tear. Pour into 500 ml of cold water.', 'Stir for ten seconds. Drink.', 'Before, during or after the hard part.'].forEach((t) => { g.fillText(t, L, y); y += 46; });
  y += 50;

  // nutrition panel
  const pw = R - L, ph = 640;
  g.fillStyle = '#efe9e2'; g.fillRect(L, y, pw, ph);
  g.fillStyle = '#111';
  g.font = '900 54px Archivo, sans-serif'; g.fillText('Nutrition Facts', L + 30, y + 70);
  g.fillRect(L + 30, y + 92, pw - 60, 12);
  g.font = '600 28px Inter, sans-serif';
  g.fillText('Serving size 1 sachet (7 g)', L + 30, y + 140);
  g.fillRect(L + 30, y + 160, pw - 60, 5);
  const rows = [['Calories', '10'], ['Total sugars', '0 g'], ['Sodium', '500 mg'], ['Chloride', '780 mg'], ['Potassium', '200 mg'], ['Magnesium', '60 mg'], ['Caffeine (natural)', '0 mg']];
  let ry = y + 210;
  rows.forEach(([k, v], i) => {
    g.font = (i === 0 ? '900 34px' : '600 30px') + ' Inter, sans-serif';
    g.fillText(k, L + 30, ry);
    g.textAlign = 'right'; g.fillText(v, R - 30, ry); g.textAlign = 'left';
    g.fillRect(L + 30, ry + 16, pw - 60, 2);
    ry += 58;
  });
  g.font = '500 22px Inter, sans-serif';
  g.fillText('Ingredients: sodium citrate, salt, potassium citrate, magnesium', L + 30, ry + 10);
  g.fillText('citrate, citric acid, natural cola flavour, caramel colour, stevia.', L + 30, ry + 40);
  y += ph + 70;

  // barcode
  let bx = L;
  g.fillStyle = '#efe9e2'; g.fillRect(L, y, 380, 170);
  g.fillStyle = '#111';
  for (let i = 0; i < 64; i++) { const w = 2 + Math.floor(rand() * 4); if (rand() > 0.42) g.fillRect(bx + 20, y + 16, w, 118); bx += w + 1.6; if (bx > L + 340) break; }
  g.font = '600 20px Inter, sans-serif'; g.fillText('5  012345  678906', L + 70, y + 158);

  g.fillStyle = '#857c75'; g.font = '500 22px Inter, sans-serif';
  g.fillText('CHAPTERS is a fictional brand.', L + 420, y + 40);
  g.fillText('Design demo — not for sale.', L + 420, y + 72);
  g.fillText('Store cool & dry. 1 sachet / day.', L + 420, y + 104);
  return c;
}

function tex(canvas, color = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------------------------ sachet geometry */
// Pillow height of the pouch at (x, y): flat on the seals, domed in the middle.
function bulge(x, y) {
  const { w, h, seal, side, depth } = SACHET;
  const xn = Math.min(1, Math.abs(x) / (w / 2 - side));
  const bh = h / 2 - seal;
  const yn = Math.min(1, Math.abs(y) / bh);
  const bx = Math.max(0, 1 - Math.pow(xn, 3.2));
  const by = Math.max(0, 1 - Math.pow(yn, 5));
  let z = depth * Math.sqrt(bx * by);
  // soft creases near the seals, like a real filled film pouch
  const crease = (1 - by) * bx;
  z += 0.0035 * Math.sin(x * 46 + y * 9) * crease * (z > 0 ? 1 : 0);
  return Math.max(0.0018, z);   // seals keep a hair of thickness so front/back never z-fight
}

function panel(y0, y1, side) {
  const { w, h } = SACHET;
  const segY = Math.max(4, Math.round(((y1 - y0) / h) * 120));
  const geo = new THREE.PlaneGeometry(w, y1 - y0, 56, segY);
  geo.translate(0, (y0 + y1) / 2, 0);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, bulge(x, y));
    uv.setXY(i, x / w + 0.5, y / h + 0.5);
  }
  if (side < 0) geo.rotateY(Math.PI);
  geo.computeVertexNormals();
  return geo;
}

export function createSachet({ accent = COLA.accent } = {}) {
  const front = new THREE.MeshPhysicalMaterial({
    map: tex(drawFront('color', accent)),
    roughnessMap: tex(drawFront('rough', accent), false),
    bumpMap: tex(drawFront('bump', accent), false), bumpScale: 1.2,
    roughness: 1, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.5,
    sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#3a3036'),
  });
  const back = front.clone();
  back.map = tex(drawBack(accent)); back.roughnessMap = null; back.bumpMap = null; back.roughness = 0.5;
  const foil = new THREE.MeshStandardMaterial({ color: '#c9c6c4', metalness: 1, roughness: 0.32, side: THREE.BackSide });

  const { h } = SACHET;
  const yTear = h / 2 - SACHET.tearFromTop;
  const group = new THREE.Group();
  group.name = 'sachet';

  const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = false; return m; };
  const bodyF = panel(-h / 2, yTear, 1), bodyB = panel(-h / 2, yTear, -1);
  const body = new THREE.Group();
  body.add(mk(bodyF, front), mk(bodyB, back), mk(bodyF, foil), mk(bodyB, foil));
  group.add(body);

  // tear strip: pivots off the left end of the tear line
  const pivot = new THREE.Group();
  pivot.position.set(-SACHET.w / 2, yTear, 0);
  const stripF = panel(yTear, h / 2, 1), stripB = panel(yTear, h / 2, -1);
  [stripF, stripB].forEach((g) => g.translate(SACHET.w / 2, -yTear, 0));
  const strip = new THREE.Group();
  strip.add(mk(stripF, front), mk(stripB, back), mk(stripF, foil), mk(stripB, foil));
  pivot.add(strip);
  group.add(pivot);

  const mouthLocal = new THREE.Vector3(0, yTear, 0);

  function setTear(t) {
    t = THREE.MathUtils.clamp(t, 0, 1);
    const e = t * t;
    pivot.rotation.set(e * 1.3, e * 0.6, -t * 0.55 - e * 0.5);
    pivot.position.set(-SACHET.w / 2 + e * 0.35, yTear + t * 0.12 + e * 0.55, e * 0.45);
    const s = 1 - THREE.MathUtils.smoothstep(t, 0.7, 1);
    pivot.scale.setScalar(Math.max(0.0001, s));
    pivot.visible = s > 0.002;
  }
  setTear(0);
  return { group, body, strip: pivot, mouthLocal, setTear, materials: { front, back, foil } };
}

/* ------------------------------------------------------------------ glass + water */
function shellMaterial(base, side) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#dfe6ea', metalness: 0, roughness: 0.03, transparent: true, opacity: base, side, depthWrite: false,
    clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, ior: 1.5, envMapIntensity: 1.6,
  });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6);
      gl_FragColor.a = clamp(gl_FragColor.a + fres * 0.7 + smoothstep(0.35, 0.9, dot(gl_FragColor.rgb, vec3(0.33))) * 0.8, 0.0, 1.0);`);
  };
  return m;
}

const rAt = (y) => GLASS.r0 + (GLASS.r1 - GLASS.r0) * (y / GLASS.H);

export function createGlass() {
  const { H, wall, base, r0, r1 } = GLASS;
  const group = new THREE.Group();
  group.name = 'glass';

  const prof = [
    new THREE.Vector2(0, 0), new THREE.Vector2(r0 - 0.03, 0), new THREE.Vector2(r0 - 0.004, 0.006), new THREE.Vector2(r0, 0.03),
  ];
  for (let i = 1; i <= 12; i++) { const y = 0.03 + (H - 0.03) * (i / 12); prof.push(new THREE.Vector2(rAt(y), y)); }
  prof.push(new THREE.Vector2(r1 - wall * 0.25, H + 0.006), new THREE.Vector2(r1 - wall * 0.75, H + 0.006), new THREE.Vector2(r1 - wall, H));
  for (let i = 12; i >= 0; i--) { const y = base + (H - base) * (i / 12); prof.push(new THREE.Vector2(rAt(y) - wall, y)); }
  prof.push(new THREE.Vector2(r0 - wall - 0.03, base - 0.004), new THREE.Vector2(0, base - 0.006));
  // Transmission can't see other transmissive objects, so the tumbler is a reflective transparent
  // shell with a Fresnel rim and the WATER carries the refraction.
  const glassMat = shellMaterial(0.07, THREE.FrontSide);
  const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), glassMat);
  glass.renderOrder = 2;
  group.add(glass);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.55, ior: 1.33,
    attenuationColor: new THREE.Color(COLA.water), attenuationDistance: 6,
    clearcoat: 0, envMapIntensity: 0.4, specularIntensity: 0.7,
  });
  const water = new THREE.Mesh(new THREE.BufferGeometry(), waterMat);
  water.renderOrder = 1;
  group.add(water);

  let fill = -1;
  const surfaceY = (f) => base + 0.002 + (H - base - 0.06) * f;
  function setFill(f) {
    f = THREE.MathUtils.clamp(f, 0.02, 1);
    if (Math.abs(f - fill) < 0.004) return;
    fill = f;
    const top = surfaceY(f), inset = 0.004;
    const pts = [new THREE.Vector2(0, base + 0.002), new THREE.Vector2(rAt(base) - wall - inset - 0.02, base + 0.002), new THREE.Vector2(rAt(base + 0.02) - wall - inset, base + 0.02)];
    for (let i = 1; i <= 8; i++) { const y = base + 0.02 + (top - base - 0.02) * (i / 8); pts.push(new THREE.Vector2(rAt(y) - wall - inset, y)); }
    pts.push(new THREE.Vector2(rAt(top) - wall - inset - 0.01, top + 0.007), new THREE.Vector2(rAt(top) - wall - 0.04, top + 0.001), new THREE.Vector2(0, top));
    water.geometry.dispose();
    water.geometry = new THREE.LatheGeometry(pts, 96);
  }
  setFill(0.72);

  const cWater = new THREE.Color(COLA.water), cCola = new THREE.Color(COLA.liquid), cTint = new THREE.Color(COLA.liquidTint);
  function setMix(m) {
    m = THREE.MathUtils.clamp(m, 0, 1);
    waterMat.attenuationColor.copy(cWater).lerp(cCola, m);
    waterMat.attenuationDistance = THREE.MathUtils.lerp(6, 0.34, Math.pow(m, 0.6));
    waterMat.color.set('#ffffff').lerp(cTint, m * 0.5);
  }
  setMix(0);

  /* shards: irregular columns of the wall, cut at random heights, plus the heavy base */
  const shardMat = shellMaterial(0.16, THREE.DoubleSide);
  const shards = [];
  const shardGroup = new THREE.Group();
  shardGroup.visible = false;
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
      const geo = new THREE.LatheGeometry(pts, 5, phi, Math.min(len, TAU - phi + 0.2));
      addShard(geo);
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
    m.position.copy(ctr);
    shardGroup.add(m);
    const out = new THREE.Vector3(ctr.x, 0, ctr.z);
    if (out.lengthSq() < 1e-4) out.set(rand() - 0.5, 0, rand() - 0.5);
    out.normalize();
    shards.push({
      mesh: m, home: ctr.clone(),
      dir: new THREE.Vector3(out.x, 0.15 + rand() * 0.9 - (ctr.y < 0.2 ? 0.6 : 0), out.z).normalize(),
      dist: 0.9 + rand() * 1.3,
      axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
      spin: (rand() - 0.5) * 9,
    });
  }

  const q = new THREE.Quaternion(), tmp = new THREE.Vector3();
  /* b: 0 intact → 1 fully exploded. drift: extra outward travel over time/chapters.
     gather: 0..1 pulls every shard into `target` (group-local) and shrinks it away. */
  function setShatter(b, drift = 0, gather = 0, target = null, time = 0) {
    const on = b > 0.0015 && gather < 0.999;
    shardGroup.visible = on;
    glass.visible = !on && (b <= 0.0015 || gather >= 0.999);
    water.visible = glass.visible;
    if (!on) return;
    const e = 1 - Math.pow(1 - THREE.MathUtils.clamp(b, 0, 1), 3);
    const gE = gather * gather * (3 - 2 * gather);
    shards.forEach((s, i) => {
      const d = s.dist * (e + drift * 0.18);
      tmp.copy(s.home).addScaledVector(s.dir, d);
      tmp.y += Math.sin(time * 0.6 + i) * 0.04 * e;
      if (target) tmp.lerp(target, gE);
      s.mesh.position.copy(tmp);
      q.setFromAxisAngle(s.axis, s.spin * (e + drift * 0.3) + time * 0.15 * e);
      s.mesh.quaternion.copy(q);
      s.mesh.scale.setScalar(Math.max(0.0001, 1 - gE));
    });
  }

  return { group, glass, water, shardGroup, setFill, setMix, setShatter, surfaceY: () => surfaceY(fill), innerRadius: (y) => rAt(y) - wall, materials: { glassMat, waterMat, shardMat } };
}
