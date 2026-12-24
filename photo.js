// Photo work that needs no model: resize, cut out a plain background, read the colours.
import { lab, dE, tone } from './engine.js';
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const blobOf = (c, type, q) => new Promise((r, x) => c.toBlob(b => b ? r(b) : x(new Error('Could not save the photo')), type, q));
const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

function background(d, w, h) { // flood fill inwards from the edges; null when the edge is not plain
  const px = i => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], edge = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  if (edge.filter(i => d[i * 4 + 3] < 40).length > edge.length * .3) { const m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] < 100 ? 1 : 0; return { m, plain: true, clear: true }; }
  const med = [0, 1, 2].map(k => edge.map(i => d[i * 4 + k]).sort((a, b) => a - b)[edge.length >> 1]);
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const plain = edge.filter(i => far(px(i), med) < 42).length / edge.length > .82;
  const m = new Uint8Array(w * h), st = edge.filter(i => far(px(i), med) < 42); st.forEach(i => m[i] = 1);
  while (st.length) { const i = st.pop(), x = i % w, p = px(i);
    for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j !== false && j >= 0 && j < m.length && !m[j]) { const q = px(j); if (far(q, med) < 46 && far(q, p) < 14) { m[j] = 1; st.push(j); } } }
  return { m, plain };
}
function colors(d, m, w, h) {
  const pts = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (m[i] || d[i * 4 + 3] < 120) continue;
    const c = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], cx = x / w - .5, cy = y / h - .5; pts.push({ c, l: lab(hex(c)), w: Math.exp(-(cx * cx + cy * cy) * 6) }); }
  if (pts.length < 20) return [];
  const D = (a, b) => (a[0] - b[0]) ** 2 * .6 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const mid = [pts[pts.length >> 1].l]; while (mid.length < 5) mid.push(pts.reduce((b, p) => { const v = Math.min(...mid.map(k => D(p.l, k))) * p.w; return v > b[1] ? [p.l, v] : b; }, [pts[0].l, -1])[0]);
  let g; for (let n = 0; n < 10; n++) { g = mid.map(() => ({ w: 0, l: [0, 0, 0], c: [0, 0, 0] }));
    for (const p of pts) { let k = 0; for (let j = 1; j < 5; j++) if (D(p.l, mid[j]) < D(p.l, mid[k])) k = j; const q = g[k]; q.w += p.w; for (let z = 0; z < 3; z++) { q.l[z] += p.l[z] * p.w; q.c[z] += p.c[z] * p.w; } }
    g.forEach((q, k) => { if (q.w) mid[k] = q.l.map(v => v / q.w); }); }
  // A colour that is denser along the photo's edges than in its middle is floor or wall, not clothing.
  const at = g.map(() => [0, 0]); let nr = 0, nm = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, u = x / w, v = y / h, ring = u < .1 || u > .9 || v < .07 || v > .93, core = u > .28 && u < .72 && v > .25 && v < .75; if (!ring && !core || d[i + 3] < 120) continue;
    const l = lab(hex([d[i], d[i + 1], d[i + 2]])); let k = 0; for (let j = 1; j < 5; j++) if (D(l, mid[j]) < D(l, mid[k])) k = j; at[k][ring ? 0 : 1]++; ring ? nr++ : nm++; }
  const cloth = g.filter((q, k) => q.w && at[k][0] / (nr || 1) <= 1.25 * at[k][1] / (nm || 1)); if (cloth.length && cloth.reduce((s, q) => s + q.w, 0) > .12 * g.reduce((s, q) => s + q.w, 0)) g = cloth;
  const tot = g.reduce((s, q) => s + q.w, 0), out = [];
  for (const q of g.filter(q => q.w).sort((a, b) => b.w - a.w)) { const v = { hex: hex(q.c.map(x => x / q.w)), share: q.w / tot }, near = out.find(o => dE(o.hex, v.hex) < 17); if (near) near.share += v.share; else out.push(v); }
  // White clothes photographed indoors come out light grey.
  for (const c of out) { const t = tone(c.hex); if (t.C < 8 && t.L > 72) c.hex = '#f4f4f4'; }
  return out.sort((a, b) => b.share - a.share).filter((c, i) => !i || c.share > .1).slice(0, 3);
}
export async function readPhoto(file) {
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error('This photo could not be opened. Try a JPEG, PNG or screenshot.'); }
  const k = Math.min(1, 720 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const img = x.getImageData(0, 0, w, h), bg = background(img.data, w, h), gone = bg.m.reduce((s, v) => s + v, 0) / bg.m.length;
  // colours, on a small copy
  const f = Math.min(1, 110 / Math.max(w, h)), sw = Math.max(1, Math.round(w * f)), sh = Math.max(1, Math.round(h * f)), sc = canvas(sw, sh), sx = sc.getContext('2d'); sx.drawImage(c, 0, 0, sw, sh);
  const sm = new Uint8Array(sw * sh); if (gone < .93) for (let yy = 0; yy < sh; yy++) for (let xx = 0; xx < sw; xx++) sm[yy * sw + xx] = bg.m[Math.min(h - 1, Math.floor(yy / f)) * w + Math.min(w - 1, Math.floor(xx / f))];
  const cols = colors(sx.getImageData(0, 0, sw, sh).data, sm, sw, sh);
  // flat copy for the model and for display
  const flat = canvas(w, h), fx = flat.getContext('2d'); fx.fillStyle = '#fff'; fx.fillRect(0, 0, w, h); fx.drawImage(c, 0, 0);
  const photo = await blobOf(flat, 'image/jpeg', .86); let cut = null;
  if (bg.plain && gone > .12 && gone < .93) {
    // drop loose specks of floor: keep only parts at least 4% the size of the largest
    const id = new Int32Array(w * h), size = [0];
    for (let i = 0; i < id.length; i++) if (!bg.m[i] && !id[i]) { const n = size.length, st = [i]; id[i] = n; size[n] = 0;
      while (st.length) { const p = st.pop(), X = p % w; size[n]++; for (const q of [X && p - 1, X < w - 1 && p + 1, p - w, p + w]) if (q !== false && q >= 0 && q < id.length && !bg.m[q] && !id[q]) { id[q] = n; st.push(q); } } }
    const big = size.reduce((m, v) => Math.max(m, v), 0); for (let i = 0; i < id.length; i++) if (id[i] && size[id[i]] < big * .04) bg.m[i] = 1;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let i = 0; i < bg.m.length; i++) { const X = i % w, Y = (i / w) | 0; if (bg.m[i]) img.data[i * 4 + 3] = 0; else { x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
      let e = 0; if (X && bg.m[i - 1]) e++; if (X < w - 1 && bg.m[i + 1]) e++; if (Y && bg.m[i - w]) e++; if (Y < h - 1 && bg.m[i + w]) e++; if (e && !bg.clear) img.data[i * 4 + 3] = 255 - e * 60; } }
    x.putImageData(img, 0, 0); const o = canvas(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(c, -x0, -y0); cut = await blobOf(o, 'image/webp', .88);
  }
  return { photo, cut, colors: cols };
}
