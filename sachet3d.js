/* CHAPTERS — the one shared product module.
   Sachet: "ur mate." electrolytes stick pack by CHAPTERS Australia — glossy printed film — pillow shape with powder lumps, knurled crimp seals with zig-zag cut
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

// stick pack ≈ 15.6 × 3.1 cm (glass = 12 cm tall)
export const SACHET = { w: 0.26, h: 1.3, seal: 0.075, side: 0.004, depth: 0.04, tearFromTop: 0.1 };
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

/* ------------------------------------------------------------------ label canvases
   The real product: "ur mate." electrolytes by CHAPTERS Australia — a long stick pack in glossy black
   film. Canvas X runs along the LENGTH (left end → torn end), canvas Y across the width. */
const CW = 2400;
const CH = Math.round(CW * SACHET.w / SACHET.h);
const L = (v) => (v / SACHET.h) * CW;            // world length → canvas px
const SEAL = L(SACHET.seal), TEAR = CW - L(SACHET.tearFromTop);
const RED = '#e1141c', RED_D = '#6a0508';

export const WORD_FONT = (S) => `italic 900 ${S}px Archivo, "Archivo Black", Impact, sans-serif`;

function spaced(g, text, x, y, spacing) {            // letter-spaced text centred on x
  const w = [...text].reduce((a, ch) => a + g.measureText(ch).width + spacing, -spacing);
  let cx = x - w / 2;
  for (const ch of text) { g.fillText(ch, cx, y); cx += g.measureText(ch).width + spacing; }
  return w;
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function crimpEnds(g, mode) {
  // left end: black crimp; right end: red → black crimp; ridges run across the width
  const ends = [[0, SEAL, mode === 'color' ? ['#1a1a1a', '#0c0c0c'] : null], [CW - SEAL, CW, mode === 'color' ? [RED, '#2a0204'] : null]];
  for (const [a, b, cols] of ends) {
    if (mode === 'color') {
      const gr = g.createLinearGradient(0, 0, 0, CH);
      gr.addColorStop(0, cols[1]); gr.addColorStop(0.35, cols[0]); gr.addColorStop(0.75, cols[0]); gr.addColorStop(1, cols[1]);
      g.fillStyle = gr; g.fillRect(a, 0, b - a, CH);
      for (let x = a; x < b; x += 9) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, 0, 3, CH); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 4, 0, 3, CH); }
    } else { g.fillStyle = mode === 'rough' ? '#707070' : '#3a3a3a'; g.fillRect(a, 0, b - a, CH); }
  }
}

function wave(g, mode) {
  const y0 = CH * 0.8;
  const edge = (x) => y0 + Math.sin(x * 0.0042 + 0.6) * CH * 0.045 + Math.sin(x * 0.011 + 2) * CH * 0.018 - Math.max(0, (x - CW * 0.55) / CW) * CH * 0.18;
  g.beginPath(); g.moveTo(SEAL, CH);
  for (let x = SEAL; x <= CW - SEAL; x += 8) g.lineTo(x, edge(x));
  g.lineTo(CW - SEAL, CH); g.closePath();
  if (mode !== 'color') { g.fillStyle = mode === 'rough' ? '#1c1c1c' : '#000'; g.fill(); return; }
  const gr = g.createLinearGradient(0, CH * 0.6, 0, CH);
  gr.addColorStop(0, '#ff2a2a'); gr.addColorStop(0.25, RED); gr.addColorStop(1, RED_D);
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  for (let i = 0; i < 220; i++) {                   // carbonation bubbles inside the cola wave, denser to the right
    const x = SEAL + Math.pow(rand(), 0.6) * (CW - SEAL * 2), y = edge(x) + 10 + rand() * (CH - edge(x));
    const r = 3 + Math.pow(rand(), 2.5) * 26;
    const b = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    b.addColorStop(0, 'rgba(255,200,170,.75)'); b.addColorStop(0.5, 'rgba(255,70,50,.25)'); b.addColorStop(0.9, 'rgba(90,0,0,.35)'); b.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  g.restore();
  g.strokeStyle = 'rgba(255,150,130,.85)'; g.lineWidth = 4;              // glossy crest highlight
  g.beginPath(); for (let x = SEAL; x <= CW - SEAL; x += 8) { const y = edge(x) + 2; x === SEAL ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
}

function chaptersLogo(g, cx, cy, s) {
  g.save(); g.translate(cx, cy); g.scale(s, s);
  g.strokeStyle = '#3f9b52'; g.fillStyle = '#3f9b52'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  // open book
  g.beginPath(); g.moveTo(-62, 10); g.quadraticCurveTo(-30, -2, 0, 18); g.quadraticCurveTo(30, -2, 62, 10); g.lineTo(62, 44); g.quadraticCurveTo(30, 32, 0, 52); g.quadraticCurveTo(-30, 32, -62, 44); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(0, 18); g.lineTo(0, 52); g.stroke();
  // sprout with two leaves
  g.beginPath(); g.moveTo(0, 14); g.quadraticCurveTo(-2, -14, 2, -34); g.stroke();
  const leaf = (dir) => { g.beginPath(); g.moveTo(1, -18); g.quadraticCurveTo(dir * 18, -58, dir * 46, -40); g.quadraticCurveTo(dir * 28, -12, 1, -18); g.fill(); };
  leaf(-1); leaf(1);
  g.restore();
}

function drawFront(mode) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d');
  const K = { color: 1, rough: 0, metal: 0 }[mode];
  // glossy black film
  if (mode === 'color') {
    const gr = g.createLinearGradient(0, 0, 0, CH);
    gr.addColorStop(0, '#0c0b0c'); gr.addColorStop(0.45, '#17151a'); gr.addColorStop(1, '#060506');
    g.fillStyle = gr;
  } else g.fillStyle = mode === 'rough' ? '#2a2a2a' : '#000';
  g.fillRect(0, 0, CW, CH);
  wave(g, mode);
  crimpEnds(g, mode);
  // red stripe just inside the left crimp
  g.fillStyle = mode === 'color' ? RED : mode === 'rough' ? '#202020' : '#000';
  g.fillRect(SEAL + 18, 0, 26, CH);

  // printed condensation droplets (part of the artwork)
  if (mode !== 'metal') for (let i = 0; i < 260; i++) {
    const x = SEAL + 60 + rand() * (CW - SEAL * 2 - 120), y = rand() * CH * 0.75;
    const r = 2 + Math.pow(rand(), 3) * 13;
    if (mode === 'color') {
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(x + r * 0.15, y + r * 0.2, r, 0, TAU); g.fill();
      const dg = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 0, x, y, r);
      dg.addColorStop(0, 'rgba(255,255,255,.95)'); dg.addColorStop(0.25, 'rgba(255,255,255,.25)'); dg.addColorStop(0.7, 'rgba(120,120,130,.12)'); dg.addColorStop(1, 'rgba(255,255,255,.35)');
      g.fillStyle = dg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    } else { g.fillStyle = '#080808'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  }

  const ink = mode === 'color' ? '#ffffff' : mode === 'rough' ? '#4a4a4a' : '#000';
  // wordmark: "ur mate" heavy italic + red dot
  const wx = SEAL + 120, wb = CH * 0.55;
  g.font = WORD_FONT(Math.round(CH * 0.58));
  g.fillStyle = ink; g.textBaseline = 'alphabetic';
  g.fillText('ur mate', wx, wb);
  const ww = g.measureText('ur mate').width;
  g.fillStyle = mode === 'color' ? RED : ink;
  g.beginPath(); g.arc(wx + ww + CH * 0.06, wb - CH * 0.045, CH * 0.048, 0, TAU); g.fill();
  const mid = wx + ww * 0.52;
  // ELECTROLYTES with red rules
  g.fillStyle = ink; g.font = `800 ${Math.round(CH * 0.105)}px Archivo, sans-serif`;
  const ew = spaced(g, 'ELECTROLYTES', mid - 0, CH * 0.71, CH * 0.022);
  g.fillStyle = mode === 'color' ? RED : ink;
  g.fillRect(mid - ew / 2 - CH * 0.42, CH * 0.675, CH * 0.36, 6);
  g.fillRect(mid + ew / 2 + CH * 0.06, CH * 0.675, CH * 0.36, 6);
  // COLA pill
  const pw = CH * 0.78, ph = CH * 0.15;
  if (mode === 'color') {
    const pg = g.createLinearGradient(0, CH * 0.76, 0, CH * 0.76 + ph);
    pg.addColorStop(0, '#ff3434'); pg.addColorStop(1, '#a30a10');
    g.fillStyle = pg;
  } else g.fillStyle = ink;
  roundRect(g, mid - pw / 2, CH * 0.755, pw, ph, ph / 2); g.fill();
  if (mode === 'color') { g.strokeStyle = 'rgba(40,0,0,.9)'; g.lineWidth = 5; g.stroke(); g.strokeStyle = 'rgba(255,140,120,.6)'; g.lineWidth = 2; roundRect(g, mid - pw / 2 + 4, CH * 0.755 + 3, pw - 8, ph * 0.5, ph / 3); g.stroke(); }
  g.fillStyle = mode === 'color' ? '#ffffff' : ink; g.font = `900 ${Math.round(CH * 0.11)}px Archivo, sans-serif`;
  spaced(g, 'COLA', mid, CH * 0.755 + ph * 0.77, CH * 0.018);

  // right panel: divider + CHAPTERS Australia mark
  const rx = CW - SEAL - L(0.21);
  g.fillStyle = mode === 'color' ? 'rgba(255,255,255,.28)' : ink; g.fillRect(rx, CH * 0.12, 3, CH * 0.56);
  const lx = rx + L(0.1);
  if (mode === 'color') chaptersLogo(g, lx, CH * 0.27, CH * 0.0028 * 100 / 100 * 1.0);
  g.fillStyle = ink; g.font = `600 ${Math.round(CH * 0.085)}px Inter, Archivo, sans-serif`;
  spaced(g, 'CHAPTERS', lx, CH * 0.52, CH * 0.01);
  g.fillStyle = mode === 'color' ? '#bdbdbd' : ink; g.font = `500 ${Math.round(CH * 0.04)}px Inter, sans-serif`;
  spaced(g, 'AUSTRALIA', lx, CH * 0.6, CH * 0.012);
  // tear notches at both long edges
  if (mode === 'color') { g.fillStyle = '#000'; [[0, 1], [CH, -1]].forEach(([y, d]) => { g.beginPath(); g.moveTo(TEAR - 10, y); g.lineTo(TEAR, y + d * 16); g.lineTo(TEAR + 10, y); g.fill(); }); }
  return c;
}

function drawBack() {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, CH);
  gr.addColorStop(0, '#0b0a0b'); gr.addColorStop(0.5, '#141216'); gr.addColorStop(1, '#070607');
  g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
  wave(g, 'color');
  crimpEnds(g, 'color');
  // fin seal down the middle of the back
  g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(SEAL, CH * 0.46, CW - SEAL * 2, CH * 0.08);
  for (let x = SEAL; x < CW - SEAL; x += 9) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, CH * 0.46, 3, CH * 0.08); }
  // directions
  const x0 = SEAL + 70;
  g.fillStyle = '#fff'; g.font = `italic 900 ${Math.round(CH * 0.16)}px Archivo, sans-serif`; g.fillText('ur mate', x0, CH * 0.24);
  g.fillStyle = RED; g.beginPath(); g.arc(x0 + g.measureText('ur mate').width + 16, CH * 0.22, 9, 0, TAU); g.fill();
  g.fillStyle = '#cfcfcf'; g.font = `500 ${Math.round(CH * 0.052)}px Inter, sans-serif`;
  g.fillText('Tear at notch. Pour into 500 ml of cold water. Stir and drink.', x0, CH * 0.36);
  // nutrition panel (placeholder values)
  const px0 = CW * 0.42, pw = CW * 0.3, py = CH * 0.08, ph = CH * 0.34;
  g.fillStyle = '#f2f2f2'; g.fillRect(px0, py, pw, ph);
  g.fillStyle = '#111'; g.font = `900 ${Math.round(CH * 0.055)}px Archivo, sans-serif`; g.fillText('NUTRITION INFORMATION', px0 + 16, py + CH * 0.07);
  g.font = `500 ${Math.round(CH * 0.035)}px Inter, sans-serif`;
  [['Servings: 1  ·  Serving size: 7 g', ''], ['Energy', '42 kJ'], ['Sugars', '0 g'], ['Sodium', '500 mg'], ['Potassium', '200 mg'], ['Magnesium', '60 mg']].forEach(([k, v], i) => {
    const y = py + CH * 0.12 + i * CH * 0.038;
    g.fillText(k, px0 + 16, y); g.textAlign = 'right'; g.fillText(v, px0 + pw - 16, y); g.textAlign = 'left';
  });
  // barcode + brand
  const bx0 = CW * 0.76;
  g.fillStyle = '#f2f2f2'; g.fillRect(bx0, CH * 0.1, CW * 0.11, CH * 0.3); g.fillStyle = '#111';
  let bx = bx0 + 14;
  for (let i = 0; i < 70 && bx < bx0 + CW * 0.11 - 16; i++) { const w = 2 + Math.floor(rand() * 4); if (rand() > 0.4) g.fillRect(bx, CH * 0.13, w, CH * 0.2); bx += w + 2; }
  chaptersLogo(g, CW - SEAL - L(0.08), CH * 0.2, 0.45);
  g.fillStyle = '#ddd'; g.font = `600 ${Math.round(CH * 0.04)}px Inter, sans-serif`; spaced(g, 'CHAPTERS AUSTRALIA', CW - SEAL - L(0.08), CH * 0.4, 3);
  return c;
}

/* film relief: crimp ridges across the width at both ends, glossy-film crinkles fanning from the seals */
function filmNormal() {
  const W = 1200, H = Math.round(W * SACHET.w / SACHET.h);
  const hf = new Float32Array(W * H);
  const sealPx = (SACHET.seal / SACHET.h) * W;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const inSeal = x < sealPx || x > W - sealPx;
    let h;
    if (inSeal) h = 0.5 * Math.sin((x / W) * TAU * 260) + 0.12 * Math.sin((y / H) * TAU * 30);
    else {
      const nx = Math.min(x - sealPx, W - sealPx - x) / (W * 0.5);
      h = fbm(x / 40, y / 40, 3) * 0.3 + noise(x / 7, y / 7) * 0.05 * (1 - nx) + noise(x / 120, y / 60) * 0.25;
    }
    hf[y * W + x] = h;
  }
  for (let i = 0; i < 60; i++) {                       // creases fanning out from the end seals
    const left = rand() < 0.5;
    const x0 = left ? sealPx : W - sealPx, y0 = rand() * H;
    const a = (rand() - 0.5) * 1.4, len = 15 + rand() * 70, s = (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.6);
    const dx = Math.cos(a) * (left ? 1 : -1), dy = Math.sin(a);
    for (let t = 0; t < len; t++) {
      const cx = x0 + dx * t, cy = y0 + dy * t, fade = Math.sin((t / len) * Math.PI);
      for (let o = -3; o <= 3; o++) {
        const xx = Math.round(cx - dy * o), yy = Math.round(cy + dx * o);
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        hf[yy * W + xx] += s * 0.5 * fade * Math.exp(-(o * o) / 4);
      }
    }
  }
  return normalCanvas(hf, W, H, 2.0);
}

/* zig-zag cut ends and a ragged tear; body and strip alpha are complementary */
function alphaCanvas(part) {
  const W = 1200, H = Math.round(W * SACHET.w / SACHET.h);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const tooth = 6, depth = 4;
  const tearX = W - (SACHET.tearFromTop / SACHET.h) * W;
  const jag = (y) => tearX + Math.sin(y * 0.2) * 1.2 + (noise(y * 0.16, 3.3) - 0.5) * 6 + (noise(y * 0.7, 7.1) - 0.5) * 2.5;
  g.fillStyle = '#fff'; g.beginPath();
  if (part === 'body') {
    for (let y = 0; y <= H + tooth; y += tooth) { g.lineTo(depth, y); g.lineTo(0, y + tooth / 2); }
    for (let y = H; y >= 0; y -= 2) g.lineTo(jag(y), y);
  } else {
    for (let y = 0; y <= H; y += 2) g.lineTo(jag(y), y);
    for (let y = H + tooth; y >= -tooth; y -= tooth) { g.lineTo(W - depth, y); g.lineTo(W, y - tooth / 2); }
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

/* ------------------------------------------------------------------ sachet geometry: a stick pack */
function bulge(x, y, side = 1) {
  const { w, h, seal, depth } = SACHET;
  const xn = Math.min(1, Math.abs(x) / (w / 2));
  const yn = Math.min(1, Math.abs(y) / (h / 2 - seal));
  const bx = Math.pow(Math.max(0, 1 - xn * xn), 0.42);          // folded long edges: round, no side seal
  const by = Math.max(0, 1 - Math.pow(yn, 7));
  let z = depth * bx * by;
  z *= 1 + (fbm(x * 14 + 3, y * 6 + 9, 3) - 0.5) * 0.22 + (-y / h) * 0.1;
  z += 0.002 * Math.sin(y * 70 + x * 20) * (1 - by) * bx;
  if (side < 0) z += 0.0035 * Math.exp(-Math.pow(x / 0.012, 2)) * by;   // fin seal down the back
  return Math.max(0.0016, z);
}

function panel(y0, y1, side, withOpen) {
  const { w, h } = SACHET;
  const yT = h / 2 - SACHET.tearFromTop;
  const segY = Math.max(6, Math.round(((y1 - y0) / h) * 260));
  const geo = new THREE.PlaneGeometry(w, y1 - y0, 40, segY);
  geo.translate(0, (y0 + y1) / 2, 0);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  const open = withOpen ? new Float32Array(p.count * 3) : null;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const z = bulge(x, y, side);
    p.setZ(i, z);
    uv.setXY(i, y / h + 0.5, 0.5 - x / w);
    if (open) {
      const xn = Math.min(1, Math.abs(x) / (w / 2));
      const k = sstep(yT - 0.16, yT, y) * (1 - Math.pow(xn, 2.2));
      open[i * 3] = x * (1 - 0.12 * k); open[i * 3 + 1] = y + 0.006 * k; open[i * 3 + 2] = z + 0.03 * k;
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
const HH = (SACHET.h / 2).toFixed(3), HW = (SACHET.w / 2).toFixed(3);
function soften(mat, off = [0, 0]) {
  const uOff = { value: new THREE.Vector2(off[0], off[1]) };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SOFT, { uOff });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uBend, uBendX, uTwist, uWave, uIdle, uEmpty, uTime; uniform vec2 uOff;`)
      .replace('#include <project_vertex>', `{
        vec2 sp = transformed.xy + uOff;
        float yn = sp.y / ${HH};
        float xn = sp.x / ${HW};
        transformed.z *= 1.0 - uEmpty * smoothstep(0.25, -0.9, yn) * 0.72;
        transformed.z += uEmpty * smoothstep(0.1, -0.95, yn) * sin(sp.x * 90.0 + yn * 12.0) * 0.003;
        float z = uBend * (yn * yn - 0.35) * 0.12 + uBendX * (xn * xn - 0.3) * 0.015;
        z += uWave * sin(yn * 6.5 - uTime * 8.0 + sp.x * 8.0) * 0.010 * (0.35 + abs(yn));
        z += uIdle * sin(yn * 3.0 + uTime * 1.6 + xn) * 0.003;
        transformed.z += z;
        float a = uTwist * yn * 0.45; float c = cos(a), s = sin(a);
        float nx = sp.x * c - transformed.z * s; float nz = sp.x * s + transformed.z * c;
        transformed.x = nx - uOff.x; transformed.z = nz;
      }
      #include <project_vertex>`);
  };
  mat.customProgramCacheKey = () => 'soft';
  return mat;
}
export const sachetSoft = SOFT;

export function createSachet() {
  const normal = tex(filmNormal(), false);
  const aBody = tex(alphaCanvas('body'), false), aStrip = tex(alphaCanvas('strip'), false);
  const front = new THREE.MeshPhysicalMaterial({
    map: tex(drawFront('color')),
    roughnessMap: tex(drawFront('rough'), false),
    metalnessMap: tex(drawFront('metal'), false),
    normalMap: normal, normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.08,       // glossy printed film
    alphaMap: aBody, alphaTest: 0.5,
  });
  const back = front.clone();
  back.map = tex(drawBack()); back.roughnessMap = null; back.metalnessMap = null; back.metalness = 0; back.roughness = 0.22;
  const foil = new THREE.MeshStandardMaterial({ color: '#d4d1cf', metalness: 1, roughness: 0.25, side: THREE.BackSide, normalMap: normal, normalScale: new THREE.Vector2(1.2, 1.2), alphaMap: aBody, alphaTest: 0.5 });
  const yT0 = SACHET.h / 2 - SACHET.tearFromTop;
  [front, back, foil].forEach((m) => soften(m));
  const frontS = front.clone(); frontS.alphaMap = aStrip;
  const backS = back.clone(); backS.alphaMap = aStrip;
  const foilS = foil.clone(); foilS.alphaMap = aStrip;
  [frontS, backS, foilS].forEach((m) => soften(m, [-SACHET.w / 2, yT0]));

  const { h } = SACHET;
  const yTear = h / 2 - SACHET.tearFromTop;
  const over = 0.012;
  const group = new THREE.Group(); group.name = 'sachet';
  const mk = (geo, mat) => new THREE.Mesh(geo, mat);

  const bodyF = panel(-h / 2, yTear + over, 1, true), bodyB = panel(-h / 2, yTear + over, -1, true);
  const body = new THREE.Group();
  const bodyMeshes = [mk(bodyF, front), mk(bodyB, back), mk(bodyF, foil), mk(bodyB, foil)];
  bodyMeshes.forEach((m) => { m.updateMorphTargets(); m.morphTargetInfluences[0] = 0; body.add(m); });
  const heap = new THREE.Mesh(new THREE.PlaneGeometry(SACHET.w * 0.7, 0.05, 20, 6), new THREE.MeshStandardMaterial({ color: COLA.powder, roughness: 0.95 }));
  heap.rotation.x = -Math.PI / 2; heap.position.set(0, yTear - 0.05, 0); heap.visible = false;
  const hp = heap.geometry.attributes.position;
  for (let i = 0; i < hp.count; i++) hp.setZ(i, (noise(hp.getX(i) * 60 + 5, hp.getY(i) * 60) - 0.5) * 0.008);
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
  const notchLocal = new THREE.Vector3(SACHET.w / 2 - 0.005, yTear, 0.02);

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
    pivot.rotation.set(e * 1.3 + wob * 0.7, e * 0.6 + wob * 0.3, -t * 0.7 - e * 0.5 + wob * 0.3);
    pivot.position.set(-SACHET.w / 2 + e * 0.3, yTear + t * 0.1 + e * 0.5, e * 0.4);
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
  surfMat.envMapIntensity = 0.45; surfMat.specularIntensity = 0.8;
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
