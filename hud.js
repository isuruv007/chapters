/* CHAPTERS — orientation + attention layer.
   - Top: segmented progress, one segment per chapter, filling as you read.
   - Bottom-left: "Chapter 03 · The pour" with a page-flip number, and a pulsing "Next: …" cue.
   - Right: table of contents (numbers; the current one expands to its title), click to jump.
   - Hotspot: a pulsing ring + leader line + label pinned to a point on the 3D product (projected by main.js). */
export function createHud({ go }) {
  const root = document.documentElement;
  const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };

  const bar = $('<div class="hud-progress" aria-hidden="true"></div>');
  const chap = $(`<div class="hud-chapter" aria-live="polite">
      <span class="hc-k">Chapter</span>
      <span class="hc-num"><span class="hc-flip"><b>00</b></span></span>
      <span class="hc-title">Chapters</span>
    </div>`);
  const next = $('<button class="hud-next" type="button"><span class="hn-k">Next</span><span class="hn-t"></span><i aria-hidden="true"></i></button>');
  const toc = $('<nav class="hud-toc" aria-label="Chapters"></nav>');
  const hot = $('<div class="hotspot" aria-hidden="true"><i class="hs-ring"></i><i class="hs-dot"></i><span class="hs-line"></span><b class="hs-label"></b></div>');
  document.body.append(bar, chap, next, toc, hot);

  let chapters = [];   // { n, title, start, end, seg, tocBtn }
  let anchorsRef = [];
  function build(anchors) {
    anchorsRef = anchors;
    const map = new Map();
    anchors.forEach((a, i) => {
      const n = a.el.dataset.chapter || '00';
      if (!map.has(n)) map.set(n, { n, title: a.el.dataset.title || '', start: i, end: i });
      else map.get(n).end = i;
    });
    chapters = [...map.values()];
    bar.innerHTML = ''; toc.innerHTML = '';
    chapters.forEach((c) => {
      c.seg = $('<span><b></b></span>'); bar.append(c.seg);
      c.tocBtn = $(`<button type="button"><span class="tn">${c.n}</span><span class="tt">${c.title}</span></button>`);
      c.tocBtn.setAttribute('aria-label', `Chapter ${c.n}: ${c.title}`);
      c.tocBtn.addEventListener('click', () => go(c.start));
      toc.append(c.tocBtn);
    });
    curN = null;
    next.onclick = () => { const c = chapters[curIdx + 1]; if (c) go(c.start); };
  }

  let curN = null, curIdx = 0;
  const flip = chap.querySelector('.hc-flip');
  const title = chap.querySelector('.hc-title');
  const nextT = next.querySelector('.hn-t');
  function update(y, ai, i, t) {
    if (!chapters.length) return;
    const pos = i + t;
    chapters.forEach((c) => {
      const f = Math.min(1, Math.max(0, (pos - c.start + 0.5) / (c.end - c.start + 1)));
      c.seg.firstChild.style.transform = `scaleX(${f})`;
    });
    const a = anchorsRef[ai];
    if (!a) return;
    const n = a.el.dataset.chapter || '00';
    const sub = a.el.dataset.title || '';
    if (n !== curN) {
      const dir = curN === null || n > curN ? 1 : -1;
      curN = n;
      curIdx = chapters.findIndex((c) => c.n === n);
      const old = flip.querySelector('b:last-child');
      const nb = document.createElement('b'); nb.textContent = n;
      nb.style.setProperty('--from', dir > 0 ? '100%' : '-100%');
      flip.append(nb);
      if (old) { old.style.setProperty('--to', dir > 0 ? '-100%' : '100%'); old.classList.add('out'); setTimeout(() => old.remove(), 700); }
      chapters.forEach((c, k) => { c.tocBtn.classList.toggle('on', k === curIdx); c.tocBtn.classList.toggle('past', k < curIdx); c.tocBtn.toggleAttribute('aria-current', k === curIdx); });
      const nx = chapters[curIdx + 1];
      next.classList.toggle('hide', !nx);
      if (nx) nextT.textContent = nx.title;
      root.dataset.ch = n;
      chap.classList.remove('pulse'); void chap.offsetWidth; chap.classList.add('pulse');
      document.querySelectorAll('.nav-links a').forEach((l) => {
        const tgt = document.querySelector(l.getAttribute('href'));
        const sec = tgt && tgt.closest('section');
        const sIdx = sec ? anchorsRef.findIndex((x) => x.el === sec) : -1;
        l.classList.toggle('on', sIdx !== -1 && anchorsRef[sIdx].el.dataset.chapter === n);
      });
    }
    if (title.textContent !== sub) title.textContent = sub;
    // the "next" cue only pulses once the reader has settled on a stop
    next.classList.toggle('settled', Math.abs(t - Math.round(t)) < 0.06);
  }

  let hx = 0, hy = 0, shown = 0;
  const label = hot.querySelector('.hs-label');
  function hotspot(x, y, amt, text = '', side = 'r') {
    if (amt > 0.01) {
      hx = hx ? hx + (x - hx) * 0.35 : x; hy = hy ? hy + (y - hy) * 0.35 : y;
      hot.style.transform = `translate3d(${hx.toFixed(1)}px, ${hy.toFixed(1)}px, 0)`;
      if (text && label.textContent !== text) label.textContent = text;
      hot.classList.toggle('left', side === 'l');
    }
    shown += (amt - shown) * 0.2;
    hot.style.opacity = shown.toFixed(3);
    hot.classList.toggle('on', amt > 0.5);
  }
  return { build, update, hotspot };
}
