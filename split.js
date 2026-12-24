// Turns the detector's many overlapping guesses for an outfit photo into one box per piece of clothing.
// raw: [{ k: class number, p: score, b: [x0, y0, x1, y1] }] with boxes as fractions of the photo.
const KIND = { 0: 'top', 1: 'top', 2: 'top', 3: 'layer', 4: 'layer', 5: 'layer', 9: 'layer', 12: 'layer', 6: 'bottom', 7: 'bottom', 8: 'bottom', 10: 'dress', 11: 'dress', 23: 'shoes', 24: 'bag', 14: 'extra', 13: 'extra', 25: 'extra', 19: 'extra' };
// first guess of the type, used until the style model has looked at the piece
const TYPE = { 0: 'shirt', 1: 'tshirt', 2: 'jumper', 3: 'cardigan', 4: 'jacket', 5: 'jacket', 9: 'coat', 12: 'coat', 6: 'trousers', 7: 'shorts', 8: 'midiskirt', 10: 'dress', 11: 'jumpsuit', 23: 'sneakers', 24: 'handbag', 14: 'hat', 13: 'sunglasses', 25: 'scarf', 19: 'belt' };
const MIN = { top: .3, layer: .4, bottom: .4, dress: .45, shoes: .35, bag: .5, extra: .75 };
const area = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
const meet = (a, b) => area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);
const iou = (a, b) => { const m = meet(a, b); return m / (area(a) + area(b) - m || 1); }, inside = (a, b) => meet(a, b) / (Math.min(area(a), area(b)) || 1);
const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
export function tidy(raw) {
  const all = raw.map(r => ({ ...r, b: r.b.map(v => Math.min(1, Math.max(0, v))), kind: KIND[r.k], type: TYPE[r.k] })).filter(r => r.kind && r.p >= MIN[r.kind] && area(r.b) > .0008).sort((a, b) => b.p - a.p);
  const keep = []; // strongest guess wins; the same kind twice in one place is the same piece
  for (const r of all.filter(r => r.kind !== 'shoes')) if (!keep.some(q => iou(q.b, r.b) > .5 || q.kind === r.kind && inside(q.b, r.b) > .6)) keep.push(r);
  let out = keep;
  for (const d of keep.filter(r => r.kind === 'dress')) { // a dress, or a top with a skirt?
    const parts = keep.filter(r => ['top', 'bottom'].includes(r.kind) && inside(r.b, d.b) > .7), low = parts.find(r => r.kind === 'bottom');
    out = low && low.p > d.p ? out.filter(r => r !== d) : out.filter(r => !parts.includes(r));
  }
  // both shoes are one piece; guesses on the hem of trousers are not shoes
  const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], on = (b, q) => { const [x, y] = mid(b); return x > q[0] && x < q[2] && y > q[1] && y < q[3]; };
  const shoes = all.filter(r => r.kind === 'shoes' && !out.some(q => ['bottom', 'dress', 'layer', 'top'].includes(q.kind) && on(r.b, q.b))), pairs = [];
  for (const s of shoes) { const size = Math.max(s.b[2] - s.b[0], s.b[3] - s.b[1]), p = pairs.find(q => { const [ax, ay] = mid(q.b), [bx, by] = mid(s.b); return Math.hypot(ax - bx, ay - by) < 2.2 * Math.max(size, q.size); }); if (p) p.b = join(p.b, s.b); else pairs.push({ ...s, size }); }
  const big = Math.max(0, ...out.map(r => area(r.b))); // drop people in the background
  out = [...out, ...pairs.sort((a, b) => area(b.b) * b.p - area(a.b) * a.p).slice(0, 1)].filter(r => ['shoes', 'extra', 'bag'].includes(r.kind) || area(r.b) > big * .12);
  const o = ['top', 'dress', 'bottom', 'layer', 'shoes', 'bag', 'extra']; return out.sort((a, b) => o.indexOf(a.kind) - o.indexOf(b.kind)).map(({ b, kind, type, p }) => ({ b, kind, type, p }));
}

const F = 'loading-splitter', ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } };
let w;
export const finder = { get on() { return ls('splitter') === 'on' && !ls(F); }, stop() { w?.terminate(); w = null; ls(F, null); } };
addEventListener('pagehide', () => ls(F, null));
export function findPieces(blob, onprogress) { finder.stop(); ls(F, '1'); // the mark stays behind if the phone closes the app while loading
  return new Promise((ok, no) => { const me = w = new Worker('split-worker.js', { type: 'module' }), end = () => { if (w === me) finder.stop(); };
    me.onmessage = ({ data: d }) => { if (d.progress !== undefined) return onprogress?.(d.progress, d.total); if (d.ready) return onprogress?.(1, 1); end(); if (d.error) return no(new Error(d.error)); ls('splitter', 'on'); ok(tidy(d.raw)); };
    me.onerror = e => { e.preventDefault?.(); end(); no(new Error('The piece finder could not start')); }; me.postMessage(blob); });
}
// Boxes she can move, resize and pick. list: [{ b: [x0, y0, x1, y1], kind }]. Changes the boxes in place.
export function boxEditor(el, list, picked, onpick) {
  const place = (n, b) => Object.assign(n.style, { left: b[0] * 100 + '%', top: b[1] * 100 + '%', width: (b[2] - b[0]) * 100 + '%', height: (b[3] - b[1]) * 100 + '%' });
  el.querySelectorAll('.bx').forEach(n => n.remove());
  list.forEach((p, i) => { const n = document.createElement('button'); n.className = 'bx'; n.setAttribute('aria-pressed', i === picked); n.setAttribute('aria-label', `Piece ${i + 1}. Arrow keys move it, with Shift they resize it`); n.innerHTML = `<b>${i + 1}</b>${i === picked ? '<i data-h="0"></i><i data-h="1"></i>' : ''}`; place(n, p.b); el.append(n);
    const change = (from, dx, dy, h) => { let [a, b, c, d] = from; const M = .05;
      if (h === '0') { a = Math.min(c - M, Math.max(0, a + dx)); b = Math.min(d - M, Math.max(0, b + dy)); } else if (h === '1') { c = Math.max(a + M, Math.min(1, c + dx)); d = Math.max(b + M, Math.min(1, d + dy)); }
      else { dx = Math.max(-a, Math.min(1 - c, dx)); dy = Math.max(-b, Math.min(1 - d, dy)); a += dx; c += dx; b += dy; d += dy; } p.b = [a, b, c, d]; place(n, p.b); };
    n.onpointerdown = e => { if (i !== picked) return; e.preventDefault(); n.focus({ preventScroll: true }); const r = el.getBoundingClientRect(), from = [...p.b], h = e.target.dataset.h; n.setPointerCapture(e.pointerId);
      n.onpointermove = m => change(from, (m.clientX - e.clientX) / r.width, (m.clientY - e.clientY) / r.height, h); n.onpointerup = n.onpointercancel = () => { n.onpointermove = null; }; };
    n.onclick = () => { if (i !== picked) onpick(i); };
    n.onkeydown = e => { const m = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[e.key]; if (m && i === picked) { e.preventDefault(); change(p.b, ...m, e.shiftKey ? '1' : undefined); } }; });
}
