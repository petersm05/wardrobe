// Pure matching logic: colours, scoring, outfit ideas and the shopping check. No DOM.
import { typeOf, SLOTS, PATTERNS } from './labels.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function lab(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92);
  const f = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const memo = new Map();
export function tone(hex) {
  if (memo.has(hex)) return memo.get(hex);
  const [L, a, b] = lab(hex), C = Math.hypot(a, b), h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
  const neutral = C < 11 || L < 14 || (C < 32 && h > 40 && h < 95) || (h > 235 && h < 305 && (C < 26 && L < 60 || L < 30));
  const v = { L, a, b, C, h, neutral }; memo.set(hex, v); return v;
}
export const dE = (x, y) => { const p = tone(x), q = tone(y); return Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b); };

// In photos of someone wearing the piece, skin is not one of its colours.
const skin = hex => { const { L, C, h } = tone(hex); return L > 48 && L < 90 && C > 14 && C < 46 && h > 38 && h < 82; };
export const dropSkin = cols => { const rest = cols.filter(c => !skin(c.hex)); return rest.reduce((s, c) => s + c.share, 0) > .15 ? rest : cols; };

export const PALETTE = [['Black', '#161616'], ['Charcoal', '#45474b'], ['Grey', '#8f9194'], ['Light grey', '#cfd0d1'], ['White', '#fafafa'], ['Cream', '#f1e7d0'], ['Beige', '#d8c3a0'], ['Camel', '#b98a54'], ['Brown', '#6b4630'], ['Navy', '#1c2747'], ['Denim', '#54718f'], ['Blue', '#2563c9'], ['Royal blue', '#2b32c4'], ['Light blue', '#a9cbe8'], ['Teal', '#157a7c'], ['Green', '#2e8b4a'], ['Olive', '#6c6b3a'], ['Sage', '#a9b79a'], ['Mint', '#b5e3cd'], ['Yellow', '#f2cf3a'], ['Mustard', '#c8952b'], ['Orange', '#e8792b'], ['Rust', '#a94a26'], ['Coral', '#f28a78'], ['Red', '#c9242b'], ['Burgundy', '#641a2b'], ['Pink', '#f2afc3'], ['Fuchsia', '#d42a82'], ['Lilac', '#c5b2e0'], ['Purple', '#6a3a91'], ['Violet', '#7a6a9c'], ['Dusty rose', '#a86f76'], ['Slate blue', '#4a5c72']];
export const colorName = hex => PALETTE.reduce((m, p) => { const d = dE(hex, p[1]); return d < m[1] ? [p[0], d] : m; }, ['', 1e9])[0];

function twoColors(x, y) {
  const p = tone(x), q = tone(y), n = colorName(x).toLowerCase(), m = colorName(y).toLowerCase(), dL = Math.abs(p.L - q.L), d = dE(x, y);
  if (p.neutral && q.neutral) {
    if (d < 12 || n === m) return [.8, `${n} head to toe reads as one line`, 'one'];
    if (dL > 35) return [.88, `${n} and ${m} give a clean contrast`, 'contrast'];
    return [.72, `${n} and ${m} are quiet neutrals`, 'quiet'];
  }
  if (p.neutral || q.neutral) { const [ne, co] = p.neutral ? [n, m] : [m, n]; return [.84, `${ne} lets the ${co} stand out`, 'pop']; }
  let dh = Math.abs(p.h - q.h); dh = Math.min(dh, 360 - dh);
  let s, w, kind = dh < 25 ? 'family' : dh < 60 ? 'neighbour' : dh < 150 ? 'bold' : 'opposite';
  if (dh < 25) [s, w] = dL > 12 || d < 8 ? [.83, `two shades of the same colour family`] : [.6, n === m ? `two ${n} pieces that are close but not quite the same` : `${n} and ${m} are close but not quite the same`];
  else if (dh < 60) [s, w] = [.7, `${n} and ${m} sit side by side on the colour wheel`];
  else if (dh < 120) [s, w] = [.4, `${n} with ${m} is a bold mix`];
  else if (dh < 150) [s, w] = [.58, `${n} with ${m} is a playful mix`];
  else [s, w] = [.76, `${n} and ${m} are opposites that lift each other`];
  const soft = clamp((34 - Math.min(p.C, q.C)) / 34); // muted colours clash less
  return [s + (.74 - s) * soft * .7, w, kind];
}
export function colorPair(a, b) {
  if (!a.colors?.length || !b.colors?.length) return [.65, '', ''];
  const [s, w, kind] = twoColors(a.colors[0].hex, b.colors[0].hex);
  for (const [x, y] of [[a, b], [b, a]]) if (x.pattern !== 'plain')
    for (const c of x.colors.slice(1)) if (!tone(c.hex).neutral && dE(c.hex, y.colors[0].hex) < 20)
      return [Math.min(.95, s + .12), `it picks up the ${colorName(c.hex).toLowerCase()} in the ${typeOf(x.type).label.toLowerCase()}`, 'echo'];
  return [s, w, kind];
}
export const slotOf = i => typeOf(i.type).slot;
export const sig = ids => [...ids].sort().join('|');
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
export const SIM = { lo: .5, hi: .85, twin: .78 };
export const GOOD = .82;

// ---- learning from feedback
// Every pair of clothes in an outfit is described by simple traits. Likes and dislikes are counted per trait,
// so "no" to a few bold colour mixes lowers all bold colour mixes, also between clothes she has never rated.
export function traits(a, b) {
  const [, , kind] = colorPair(a, b), pats = [a, b].filter(x => x.pattern !== 'plain' && x.pattern), ty = [a.type, b.type].sort();
  return [kind && 'rel:' + kind, ...new Set([a, b].filter(x => x.colors?.length).map(x => 'col:' + colorName(x.colors[0].hex))), 'pat:' + pats.length, ...new Set(pats.map(x => 'p:' + x.pattern)),
    'gap:' + Math.abs(a.form - b.form), 'lvl:' + (a.form + b.form), 'tt:' + ty.join('+'), ...ty.map(t => 't:' + t)].filter(Boolean);
}
const CORE = ['top', 'bottom', 'dress', 'layer', 'shoes'];
export const pairsOf = list => { const l = list.filter(i => CORE.includes(slotOf(i))), r = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) r.push({ a: l[i].id, b: l[j].id, f: traits(l[i], l[j]) }); return r; };
const ABOUT = { colour: ['rel', 'col'], pattern: ['pat', 'p'], style: ['tt', 't', 'gap'], dressy: ['lvl'], casual: ['lvl'] };
const PART = { rel: .5, col: .3, pat: .4, p: .3, gap: .25, lvl: .3, tt: .4, t: .3 };
export class Taste {
  constructor(votes) { // vote: { good, size, why: [], piece, pairs }
    this.n = new Map(); this.g = {}; this.total = 0;
    for (const v of votes) { if (v.why?.includes('today')) continue;
      const on = new Set((v.why || []).flatMap(w => ABOUT[w] || [])), pairs = v.piece ? v.pairs.filter(p => p.a === v.piece || p.b === v.piece) : v.pairs; if (!pairs.length) continue;
      const seen = new Map(), key = v.good ? 'p' : 'n'; this.total += v.size || 1;
      for (const p of pairs) for (const f of p.f) seen.set(f, (seen.get(f) || 0) + 1 / pairs.length);
      // what she names counts most; the rest of the outfit still counts a little
      const credit = k => (v.size || 1) * (on.size ? on.has(k) ? 1.8 : .4 : v.piece ? 1.4 : 1);
      for (const k of new Set([...seen.keys()].map(f => f.split(':')[0]))) (this.g[k] ||= { p: 0, n: 0 })[key] += credit(k);
      for (const [f, k] of seen) { const s = this.n.get(f) || { p: 0, n: 0 }; s[key] += credit(f.split(':')[0]) * Math.sqrt(k); this.n.set(f, s); } }
  }
  // how much more (or less) often she likes outfits with this trait than outfits in general
  of(f) { const s = this.n.get(f); if (!s) return 0; const g = this.g[f.split(':')[0]], base = (g.p + 2) / (g.p + g.n + 4); return (s.p + 2 * base) / (s.p + s.n + 2) - base; }
  pair(a, b) { if (!this.total) return 0; const g = {}; for (const f of traits(a, b)) { const k = f.split(':')[0]; (g[k] ||= []).push(this.of(f)); }
    let s = 0; for (const k in g) s += PART[k] * g[k].reduce((x, y) => x + y, 0) / g[k].length; return Math.max(-.35, Math.min(.2, s)); }
  learned() { const l = [...this.n].map(([f, s]) => ({ f, w: this.of(f), n: s.p + s.n })).filter(x => Math.abs(x.w) > .14 && x.n > (/^(t|tt|col|p):/.test(x.f) ? 3.5 : 2.5) && !/^gap/.test(x.f)).sort((a, b) => Math.abs(b.w) - Math.abs(a.w)); return { likes: l.filter(x => x.w > 0).slice(0, 5), avoids: l.filter(x => x.w < 0).slice(0, 5) }; }
}
const REL = { one: 'One neutral head to toe', contrast: 'Dark and light neutrals', quiet: 'Soft neutrals together', pop: 'A neutral with one colour', family: 'Shades of one colour', neighbour: 'Colours that sit close together', bold: 'Bold colour mixes', opposite: 'Opposite colours', echo: 'A colour picked up from a print' };
export function say(f) { const [k, v] = f.split(':'), L = t => typeOf(t).label.toLowerCase();
  const s = k === 'rel' ? REL[v] : k === 'col' ? `${v} pieces` : k === 'pat' ? ['Plain with plain', 'One pattern with something plain', 'Two patterns together'][v] : k === 'p' ? `${PATTERNS.find(p => p.id === v)?.label} pieces` : k === 'gap' ? ['Everything equally dressy or casual', 'A slight mix of casual and smart', 'Casual mixed with dressy'][v]
    : k === 'lvl' ? ['Fully casual looks', 'Mostly casual looks', 'Smart looks', 'Dressy looks', 'Very dressy looks'][v] : k === 'tt' ? v.split('+').map(L).join(' with ') : `Looks with ${L(v)}`; return s[0].toUpperCase() + s.slice(1); }
const SIMS = new Map(); // photo likeness never changes, so keep it between rebuilds

export class Stylist {
  constructor(items, outfits, nos, likes = []) {
    this.items = new Map(items.map(i => [i.id, i])); this.sims = SIMS; this.pairs = new Map();
    this.seen = new Set([...outfits, ...nos, ...likes].map(o => sig(o.itemIds)));
    const split = (list, w) => list.flatMap(o => { const v = o.itemIds.map(id => this.items.get(id)).filter(Boolean), r = [];
      for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (!o.piece || v[i].id === o.piece || v[j].id === o.piece) r.push({ a: v[i], b: v[j], o, w }); return r; });
    this.yes = [...split(outfits, 1), ...split(likes, .8)]; this.no = split(nos.filter(o => !o.why?.includes('today')), .5);
    const pairs = o => o.pairs || pairsOf(o.itemIds.map(id => this.items.get(id)).filter(Boolean));
    this.taste_ = new Taste([...outfits.map(o => ({ good: true, size: (o.fav ? 2.5 : 1.5) + (o.worn?.length ? .5 : 0), why: o.fav ? o.why : [], pairs: pairs(o) })), ...likes.map(o => ({ good: true, why: o.why, piece: o.piece, pairs: pairs(o) })), ...nos.map(o => ({ good: false, why: o.why, piece: o.piece, pairs: pairs(o) }))]);
    const good = outfits.length + likes.length; this.w = .3 * good / (good + 6);
    this.wn = .3 * nos.length / (nos.length + 8);
  }
  sim(a, b) {
    if (a.id === b.id) return 1; if (!a.emb || !b.emb) return 0;
    const k = a.id < b.id ? a.id + b.id : b.id + a.id; let s = this.sims.get(k);
    if (s === undefined) this.sims.set(k, s = dot(a.emb, b.emb)); return s;
  }
  near(a, b) { return slotOf(a) !== slotOf(b) ? 0 : clamp((this.sim(a, b) - SIM.lo) / (SIM.hi - SIM.lo)) ** 2; }
  taste(a, b, list) { let best = 0, ex = null;
    for (const p of list) for (const [x, y] of [[p.a, p.b], [p.b, p.a]]) { const n = this.near(a, x); if (n * p.w <= best) continue; const s = n * this.near(b, y) * p.w; if (s > best) { best = s; ex = p; } }
    return [best, ex]; }
  pair(a, b) {
    const k = a.id < b.id ? a.id + '~' + b.id : b.id + '~' + a.id; let r = this.pairs.get(k); if (r) return r;
    const [col, why] = colorPair(a, b), t = this.taste_.pair(a, b);
    const form = [1, .68, .1][Math.abs(a.form - b.form)], warm = [1, .82, .3][Math.abs(a.warm - b.warm)];
    const pa = a.pattern !== 'plain', pb = b.pattern !== 'plain';
    const shared = pa && pb && a.colors?.some(c => b.colors?.some(d => dE(c.hex, d.hex) < 16));
    const pat = pa && pb ? (shared ? .65 : .35) : pa || pb ? .92 : .86;
    const [y, ex] = this.taste(a, b, this.yes), [n] = this.taste(a, b, this.no);
    r = { s: clamp(.5 * col + .2 * form + .15 * warm + .15 * pat + this.w * y - this.wn * n + t), t, col, why, pat, shared, y, ex };
    this.pairs.set(k, r); return r;
  }
  score(list) {
    if (list.length < 2) return { s: 0, reasons: [] };
    let s = 0, w = 0, low = 1, all = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const p = this.pair(list[i], list[j]), k = [list[i], list[j]].some(x => ['bag', 'extra'].includes(slotOf(x))) ? .4 : 1;
      s += p.s * k; w += k; if (k === 1) low = Math.min(low, p.s); all.push({ ...p, a: list[i], b: list[j], k });
    }
    const hues = []; // more than two strong colours starts to look busy
    for (const i of list) { const c = i.colors?.[0] && tone(i.colors[0].hex); if (c && !c.neutral && c.C > 28 && !hues.some(h => Math.min(Math.abs(h - c.h), 360 - Math.abs(h - c.h)) < 30)) hues.push(c.h); }
    const total = clamp(.75 * s / w + .25 * low - Math.max(0, hues.length - 2) * .1);
    const reasons = [], fav = all.filter(p => p.y > .35 && !(this.seen.has(sig(list.map(x => x.id))))).sort((a, b) => b.y - a.y)[0];
    const tr = !fav && all.filter(p => p.k === 1 && p.t > .06).sort((a, b) => b.t - a.t)[0], tf = tr && traits(tr.a, tr.b).map(f => [f, this.taste_.of(f)]).filter(x => x[1] > .1 && !/^(t|gap|lvl)$/.test(x[0].split(':')[0])).sort((a, b) => b[1] - a[1])[0];
    if (tf) { const x = say(tf[0]); reasons.push(`You seem to like this: ${x[0].toLowerCase() + x.slice(1)}`); }
    if (fav) reasons.push(`Close to ${fav.ex.o.name ? `“${fav.ex.o.name}”` : 'an outfit'} you liked`);
    const main = p => ['top', 'bottom', 'dress', 'layer'].includes(slotOf(p.a)) && ['top', 'bottom', 'dress', 'layer'].includes(slotOf(p.b)) ? 1 : 0; // talk about the clothes before the shoes
    const c = all.filter(p => p.why && p.k === 1).sort((a, b) => main(b) - main(a) || b.col - a.col)[0];
    if (c && c.col > .69) reasons.push(c.why[0].toUpperCase() + c.why.slice(1));
    const clash = all.find(p => p.pat < .4); if (clash) reasons.push('Two different patterns together, so a braver look');
    else { const b = all.filter(p => p.k === 1 && p.col < .5)[0]; if (b) reasons.push(b.why[0].toUpperCase() + b.why.slice(1)); }
    return { s: total, reasons: reasons.slice(0, 3) };
  }
  // Ideas: score every top+bottom and every dress, then finish the best ones with shoes, a layer and a bag.
  ideas({ lock = [], season = 'any', occasion = 'any', n = 12, rnd = Math.random, wobble = .07 } = {}) {
    const ok = i => (season === 'any' || (season === 'warm' ? i.warm < 2 : i.warm > 0)) && (occasion === 'any' || (occasion === 'casual' ? i.form < 2 : occasion === 'smart' ? i.form !== 2 || slotOf(i) === 'shoes' : i.form > 0));
    const locked = new Set(lock.map(i => i.id)), pool = {};
    for (const [s] of SLOTS) { const l = lock.filter(i => slotOf(i) === s); pool[s] = l.length ? l : [...this.items.values()].filter(i => i.status === 'closet' && slotOf(i) === s && ok(i)); }
    const has = s => lock.some(i => slotOf(i) === s), bases = []; let wob = wobble; const j = () => rnd() * wob;
    if (!has('dress')) for (const t of pool.top) for (const b of pool.bottom) bases.push([[t, b], this.pair(t, b).s + j()]);
    if (!has('top') && !has('bottom')) { const best = bases.reduce((m, b) => Math.max(m, b[1]), .78); for (const d of pool.dress) bases.push([[d], best - rnd() * .12]); }
    if (bases.length && bases.length < n * 4) { const b0 = [...bases]; while (bases.length < n * 4) bases.push(...b0); wob = Math.max(wobble, .18); } // few starting points: vary the rest instead
    const fit = (list, i) => list.reduce((s, x) => s + this.pair(x, i).s, 0) / list.length;
    const add = (list, s, chance) => { if (!pool[s].length || (!has(s) && rnd() > chance)) return;
      if (has(s)) { list.push(...pool[s]); return; }
      const b = pool[s].map(i => [i, fit(list, i) + j()]).sort((a, b) => b[1] - a[1])[0]; if (b && b[1] > .62) list.push(b[0]); };
    const out = bases.sort((a, b) => b[1] - a[1]).slice(0, Math.max(120, n * 8)).map(([b]) => {
      const l = [...b]; if (has('layer')) l.push(...pool.layer); if (has('shoes')) l.push(...pool.shoes);
      if (!has('shoes')) add(l, 'shoes', 1); if (!has('layer')) add(l, 'layer', season === 'cold' ? 1 : season === 'warm' ? .15 : .45);
      add(l, 'bag', .6); add(l, 'extra', .25);
      return { items: l, ...this.score(l) };
    }).filter(o => o.items.length > 1 && !this.seen.has(sig(o.items.map(i => i.id)))).sort((a, b) => b.s - a.s);
    const used = {}, pick = [], keys = new Set(); // spread ideas over the whole closet
    for (const cap of [1, 2, 4]) for (const o of out) { if (pick.length >= n) break; const k = sig(o.items.map(i => i.id)); if (keys.has(k)) continue;
      const free = o.items.filter(i => !locked.has(i.id)); let core = free.filter(i => ['top', 'bottom', 'dress'].includes(slotOf(i))); if (!core.length) core = free.filter(i => ['shoes', 'layer'].includes(slotOf(i))); if (core.some(i => (used[i.id] || 0) >= cap)) continue;
      keys.add(k); core.forEach(i => used[i.id] = (used[i.id] || 0) + 1); pick.push(o); }
    // Now and then show something outside her usual taste, otherwise the app only confirms what it knows.
    if (this.taste_.total > 4) for (const at of [3, 8]) if (at < pick.length) { const o = out.filter(x => x.s > .6 && !keys.has(sig(x.items.map(i => i.id)))).sort((a, b) => a.s - b.s)[Math.floor(rnd() * out.length * .4)]; if (o) { keys.add(sig(o.items.map(i => i.id))); pick.splice(at, 1, { ...o, other: true }); } }
    return pick;
  }
  shop(item) {
    const s = slotOf(item), mine = [...this.items.values()].filter(i => i.status === 'closet' && i.id !== item.id);
    const other = mine.filter(i => slotOf(i) !== s && !(s === 'dress' && ['top', 'bottom'].includes(slotOf(i))) && !(['top', 'bottom'].includes(s) && slotOf(i) === 'dress'));
    const ranked = other.map(i => ({ i, s: this.pair(item, i).s })).sort((a, b) => b.s - a.s), good = ranked.filter(r => r.s >= GOOD);
    const twins = mine.filter(i => slotOf(i) === s).map(i => ({ i, v: this.sim(item, i), d: item.colors?.[0] && i.colors?.[0] ? dE(item.colors[0].hex, i.colors[0].hex) : 99 }))
      .filter(x => x.d < 18 && (x.v ? x.v > SIM.twin : x.i.type === item.type)).sort((a, b) => b.v - a.v).slice(0, 3).map(x => x.i);
    return { good, total: other.length, share: other.length ? good.length / other.length : 0, twins, outfits: this.ideas({ lock: [item], n: 6, wobble: .03 }) };
  }
}
