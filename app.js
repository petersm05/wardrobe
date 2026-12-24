import { TYPES, PATTERNS, SLOTS, typeOf } from './labels.js';
import { Stylist, pairsOf, say, PALETTE, colorName, slotOf, sig, dropSkin, dE } from './engine.js';
import { readPhoto } from './photo.js'; import { ai, ask, tags, rest } from './ai.js'; import { finder, findPieces, boxEditor } from './split.js'; import { all, put, del, uid } from './db.js';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const S = { items: [], outfits: [], nos: [], likes: [], fb: null, votes: 0, oview: 'saved', tab: 'closet', slot: 'all', q: '', season: 'any', occasion: 'any', lock: new Set(), deck: null, at: 0 };
const FORM = ['Casual', 'Smart', 'Dressy'], WARM = ['Warm weather', 'All year', 'Cold weather'];
const item = id => S.items.find(i => i.id === id), pieces = o => o.itemIds.map(item).filter(Boolean), closet = () => S.items.filter(i => i.status === 'closet'), maybes = () => S.items.filter(i => i.status === 'maybe');
let sty; const stylist = () => sty ||= new Stylist(S.items, S.outfits, S.nos, S.likes), dirty = () => { sty = null; };
const urls = new Map(), src = i => { const b = i.useCut && i.cut || i.photo, u = urls.get(i.id); if (u?.b === b) return u.u; if (u) URL.revokeObjectURL(u.u); const n = URL.createObjectURL(b); urls.set(i.id, { b, u: n }); return n; };
const autoName = i => { const c = i.colors[0] && colorName(i.colors[0].hex), p = i.pattern !== 'plain' && PATTERNS.find(x => x.id === i.pattern).label.toLowerCase(); return [c, p, typeOf(i.type).label.toLowerCase()].filter(Boolean).join(' ').replace(/^./, m => m.toUpperCase()); };
const nameOf = i => i.name || (i.emb || i.edited || i.sample ? autoName(i) : 'New piece');
const ph = i => `<span class="ph"><img class="${i.useCut && i.cut ? 'cut' : ''}" src="${src(i)}" alt="" loading="lazy"></span>`;
const titleOf = o => o.name || pieces(o).filter(i => ['top', 'bottom', 'dress'].includes(slotOf(i))).map((i, k) => k ? nameOf(i).toLowerCase() : nameOf(i)).join(', ') || 'Outfit';
const card = (i, o = {}) => `<button class="pc" data-do="${o.do || 'item'}" data-id="${esc(i.id)}" ${o.on !== undefined ? `aria-pressed="${o.on}"` : ''}>${ph(i)}${o.tag ? `<span class="tag" style="bottom:auto;top:6px">${esc(o.tag)}</span>` : ''}<span class="n">${esc(nameOf(i))}</span></button>`;
function look(list, keep) { // flat lay: main clothes left, the rest right
  const main = ['dress', 'top', 'bottom'], by = list.slice().sort((a, b) => SLOTS.findIndex(s => s[0] === slotOf(a)) - SLOTS.findIndex(s => s[0] === slotOf(b)));
  const L = by.filter(i => main.includes(slotOf(i))), R = by.filter(i => !main.includes(slotOf(i)));
  const p = i => keep ? `<button class="ph" data-do="${S.fb ? 'blame' : 'keep'}" data-id="${esc(i.id)}" data-w="${S.fb ? 'This one' : 'Keep'}" aria-pressed="${S.fb ? S.fb.piece === i.id : S.lock.has(i.id)}" aria-label="${S.fb ? 'This one:' : 'Keep'} ${esc(nameOf(i))}">${ph(i).replace(/^<span class="ph">|<\/span>$/g, '')}</button>` : ph(i);
  const col = c => c.length ? `<div>${c.map(p).join('')}</div>` : ''; return `<div class="look ${L.length && R.length ? '' : 'one'}">${col(L)}${col(R)}</div>`; }
const chips = (list, cur, act) => `<div class="chips">${list.map(([k, l]) => `<button data-do="${act}" data-id="${k}" aria-pressed="${k === cur}">${l}</button>`).join('')}</div>`;
const RAIL = `<svg class="rail" viewBox="0 0 400 230" role="img" aria-label="Clothes hanging on a rail"><path d="M20 34H380" stroke="#430d1c" stroke-width="6" stroke-linecap="round"/><g fill="none" stroke="#430d1c" stroke-width="3"><path d="M85 58V46a8 8 0 1 0-8-8M55 72 85 57l30 15M200 58V46a8 8 0 1 0-8-8M172 72l28-15 28 15M317 58V46a8 8 0 1 0-8-8M285 72l32-15 32 15"/></g><path d="M66 67 40 82l-14 60 20 5 8-32v75h62v-75l8 32 20-5-14-60-26-15c-6 14-32 14-38 0Z" fill="#fff"/><path d="M54 116h62v9H54Zm0 22h62v9H54Zm0 22h62v9H54Z" fill="#430d1c"/><path d="M178 69h44l-2 34 34 97c-32 12-76 12-108 0l34-97Z" fill="#d62839"/><path d="M222 69h-10l-2 34 16 104c10-1 20-4 28-7l-34-97Z" fill="#a91a2c"/><path d="m299 65-24 16-10 78 20 3 5-40v88h54v-88l5 40 20-3-10-78-24-16-18 40Z" fill="#e9b54a"/><path d="m299 65 18 40 18-40 8 8-26 50v87h-1v-87l-25-50Z" fill="#c08a22"/></svg>`;

const VIEW = {
  closet() {
    const mine = closet(); $('#title').textContent = 'Closet';
    $('#tools').innerHTML = `<button class="ico" data-do="settings" aria-label="Settings and backup"><svg class="ic" viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/></svg></button><button class="b" data-do="add">Add clothes</button>`;
    if (!mine.length) return `<div class="empty">${RAIL}<h2>Hang up your first pieces</h2><p>Lay each one on a plain floor or bed and take a photo from above. You can pick many photos at once.</p><button class="b" data-do="add">Add clothes</button>${exLink()}<p class="sm">Photos stay on this phone.</p></div>`;
    const have = SLOTS.filter(([s]) => mine.some(i => slotOf(i) === s)), check = mine.filter(i => i.check), q = S.q.toLowerCase();
    if (S.slot !== 'all' && S.slot !== 'check' && !have.some(h => h[0] === S.slot) || S.slot === 'check' && !check.length) S.slot = 'all';
    const list = mine.filter(i => (S.slot === 'all' || (S.slot === 'check' ? i.check : slotOf(i) === S.slot)) && (!q || (nameOf(i) + ' ' + autoName(i) + ' ' + (i.note || '')).toLowerCase().includes(q))).sort((a, b) => b.created - a.created);
    return `${mine.length > 11 ? `<p style="margin-bottom:12px"><input id="q" type="search" placeholder="Search ${mine.length} pieces" aria-label="Search" value="${esc(S.q)}"></p>` : ''}${chips([['all', `All ${mine.length}`], ...(check.length ? [['check', `To check ${check.length}`]] : []), ...have], S.slot, 'slot')}<div class="grid" id="list">${list.map(i => card(i, { tag: i.check ? 'Check' : '' })).join('') || '<p>Nothing matches that search.</p>'}</div>`;
  },
  outfits() {
    $('#title').textContent = 'Outfits'; $('#tools').innerHTML = '<button class="b" data-do="newoutfit">New outfit</button>';
    const l = S.outfits.filter(o => pieces(o).length).sort((a, b) => !!b.fav - !!a.fav || b.created - a.created);
    const lk = S.likes.filter(o => o.itemIds.every(item)).sort((a, b) => b.created - a.created); if (!lk.length) S.oview = 'saved';
    const bar = lk.length ? chips([['saved', `Saved ${l.length}`], ['liked', `Liked ideas ${lk.length}`]], S.oview, 'oview') : '';
    if (S.oview === 'liked') return bar + `<div class="looks">${lk.map(o => `<button class="pc" data-do="liked" data-id="${esc(o.id)}">${look(pieces(o))}<span class="n">${esc(titleOf(o))}</span></button>`).join('')}</div>`;
    if (!l.length) return `${bar}<div class="empty">${bar ? '' : RAIL}<h2>Save the matches you love</h2><p>Every outfit you save also teaches the app your taste, so new ideas get closer to it.</p>${closet().length > 1 ? '<button class="b" data-do="build">Put one together</button>' : '<button class="b" data-do="add">Add clothes first</button>'}<button class="b q" data-do="fromphoto">Start from an outfit photo</button></div>`;
    return `${bar}<div class="looks">${l.map(o => `<button class="pc" data-do="outfit" data-id="${esc(o.id)}">${look(pieces(o))}${o.fav ? `<span class="hrt" role="img" aria-label="Favourite">${HEART}</span>` : ''}<span class="n">${esc(titleOf(o))}</span><small>${worn(o)}</small></button>`).join('')}</div>`;
  },
  ideas() {
    $('#title').textContent = 'Ideas'; $('#tools').innerHTML = '<button class="b q" data-do="taste">Your taste</button>';
    const c = closet(), can = c.some(i => slotOf(i) === 'dress') && c.length > 1 || c.some(i => slotOf(i) === 'top') && c.some(i => slotOf(i) === 'bottom');
    if (!can) return `<div class="empty">${RAIL}<h2>Ideas need a few clothes</h2><p>Add at least one top and one bottom, or a dress and shoes.</p><button class="b" data-do="add">Add clothes</button></div>`;
    if (!S.deck) { S.lock.forEach(id => item(id)?.status || S.lock.delete(id)); S.deck = stylist().ideas({ lock: [...S.lock].map(item).filter(Boolean), season: S.season, occasion: S.occasion }); S.at = 0; S.votes = 0; S.fb = null; }
    const o = S.deck[S.at], sel = (id, label, cur, list) => `<select id="${id}" aria-label="${label}">${list.map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`,
      bar = `<div class="two" style="margin-bottom:12px">${sel('f-season', 'Weather', S.season, [['any', 'Any weather'], ['warm', 'Warm weather'], ['cold', 'Cold weather']])}${sel('f-occasion', 'Occasion', S.occasion, [['any', 'Any occasion'], ['casual', 'Casual'], ['smart', 'Smart'], ['dressy', 'Dressy']])}</div>`, fresh = S.drawn !== o; S.drawn = o;
    if (!o) return bar + `<div class="empty"><h2>${S.deck.length ? 'That was the whole set' : 'No new combinations here'}</h2><p>${S.deck.length ? 'Mix again for a fresh one.' : 'Loosen the filters or let go of a kept piece.'}</p><div class="row"><button class="b" data-do="mix">Mix again</button>${S.lock.size ? '<button class="b q" data-do="unkeep">Let go of kept pieces</button>' : ''}</div></div>`;
    return `${bar}<div class="idea ${fresh ? 'in' : ''}">${look(o.items, true)}<div ${S.fb ? 'hidden' : ''}><h2>${o.other ? 'Something different' : grade(o.s)}</h2><ul class="why">${(o.other ? ['Outside your usual taste, to see what you think'] : o.reasons).map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>${S.fb ? why() : `<div class="row eq"><button class="b q" data-do="no">${THUMB('down')}Not for me</button><button class="b q" data-do="like">${THUMB('up')}I like it</button></div><div class="row eq"><button class="b q" data-do="${S.lock.size && S.fresh ? 'mix' : 'next'}">${S.lock.size && S.fresh ? 'Change the rest' : 'Skip'}</button><button class="b" data-do="yes">Save outfit</button></div><p class="sm">${S.lock.size ? 'Ideas are built around what you keep.' : 'Tap a piece to keep it and change the rest.'}</p>`}</div>`;
  },
  shop() {
    $('#title').textContent = 'Shopping'; $('#tools').innerHTML = '<button class="b" data-do="addmaybe">Check an item</button>'; const m = maybes().sort((a, b) => b.created - a.created);
    if (!m.length) return `<div class="empty">${RAIL}<h2>Thinking of buying something?</h2><p>Add a photo from the fitting room or a screenshot from a web shop. You will see what it goes with in your own closet, and if you already own something like it.</p><button class="b" data-do="addmaybe">Check an item</button></div>`;
    const st = stylist(); return `<div class="looks">${m.map(i => { const r = st.shop(i); return `<button class="pc" data-do="report" data-id="${esc(i.id)}">${ph(i)}<span class="n">${esc(nameOf(i))}</span><small>Goes with ${r.good.length} of ${r.total}</small></button>`; }).join('')}</div>`;
  },
};
const THUMB = d => `<svg class="ic" viewBox="0 0 24 24" ${d === 'down' ? 'style="transform:rotate(180deg)"' : ''}><path d="M7 11v9H4v-9h3Zm0 0 4-8c1.700 0 2.500 1.200 2.300 2.800L12.800 9H18c1.400 0 2.200 1.200 1.900 2.500l-1.500 6.500c-.3 1.200-1.200 2-2.400 2H7"/></svg>`;
const HEART = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 20S4 15.2 4 9.3C4 6.8 5.900 5 8.100 5c1.600 0 3 .9 3.900 2.400C12.900 5.900 14.300 5 15.900 5 18.100 5 20 6.800 20 9.300 20 15.200 12 20 12 20Z"/></svg>';
const heart = o => `<button class="b q hb" data-do="fav" aria-pressed="${!!o.fav}">${HEART}${o.fav ? 'You love this one' : 'Love this outfit'}</button>${o.fav ? `<div class="fb"><h3>What do you love about it?</h3><div class="chips wrap">${WHY.yes.map(([k, l]) => `<button data-do="favwhy" data-id="${k}" aria-pressed="${!!o.why?.includes(k)}">${l}</button>`).join('')}</div><p class="sm">Optional. It helps new ideas get closer to this.</p></div>` : ''}`;
const WHY = { no: [['colour', 'The colours'], ['pattern', 'The patterns'], ['style', 'The style mix'], ['dressy', 'Too dressy'], ['casual', 'Too casual'], ['today', 'Just not today']], yes: [['colour', 'The colours'], ['pattern', 'The patterns'], ['style', 'The style mix']] };
const why = () => { const v = S.fb; return `<div class="fb"><h3>${v.good ? 'What do you like?' : 'What is off?'}</h3><div class="chips wrap">${WHY[v.good ? 'yes' : 'no'].map(([k, l]) => `<button data-do="why" data-id="${k}" aria-pressed="${v.why.includes(k)}">${l}</button>`).join('')}</div><p class="sm">Optional. Or tap the piece it is about.</p><div class="row eq"><button class="b q" data-do="unvote">Undo</button><button class="b" data-do="next">Next idea</button></div></div>`; };
function taste() { const t = stylist().taste_.learned(), n = S.likes.length + S.nos.length, list = (h, l) => l.length ? `<div><h3>${h}</h3><ul class="learn">${l.map(x => `<li><span>${esc(say(x.f))}</span><i><b style="width:${Math.min(100, Math.round(Math.abs(x.w) * 180))}%"></b></i></li>`).join('')}</ul></div>` : '';
  sheet('Your taste', `<p>${n || S.outfits.length ? `Based on ${S.likes.length} liked, ${S.nos.length} turned down and ${S.outfits.length} saved.` : 'Rate a few ideas and this page shows what the app thinks you like.'}</p>${list('You seem to like', t.likes)}${list('You seem to avoid', t.avoids)}${n && !t.likes.length && !t.avoids.length ? '<p>No clear pattern yet. About ten ratings, with both likes and dislikes, usually gives a first picture.</p>' : ''}${n ? '<button class="b r" data-do="forget">Forget my ratings and start over</button>' : ''}`); }
function liked(id) { const o = S.likes.find(x => x.id === id); if (!o) return; S.open = id; sheet('Liked idea', `<div style="max-width:380px;width:100%;margin:auto">${look(pieces(o))}</div><div class="strip">${pieces(o).map(i => card(i)).join('')}</div><button class="b" data-do="promote">Save to outfits</button><button class="b r" data-do="unlike">Stop liking this</button>`); }
const grade = s => s >= .89 ? 'A great match' : s >= .81 ? 'A good match' : s >= .7 ? 'Worth a try' : 'A daring one';
const worn = o => { const n = o.worn?.length || 0; if (!n) return 'Not worn yet'; return `Worn ${n === 1 ? 'once' : n + ' times'}, last ${new Date(Math.max(...o.worn)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`; };
function render(keepScroll) { const v = $('#view'), y = v.scrollTop; v.innerHTML = VIEW[S.tab](); v.scrollTop = keepScroll ? y : 0; showChip(v); document.querySelectorAll('nav button').forEach(b => b.dataset.tab === S.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); }
const showChip = r => r.querySelectorAll('.chips').forEach(c => { const p = c.querySelector('[aria-pressed=true]'); if (p && p.offsetLeft + p.offsetWidth > c.clientWidth) c.scrollLeft = p.offsetLeft - 40; });
const go = t => { if (S.fb && S.tab === 'ideas' && t !== 'ideas') { S.fb = null; S.at++; } S.tab = t; render(); };
let tt; function toast(msg, undo) { const t = $('#toast'); t.innerHTML = `<p>${esc(msg)}</p>${undo ? '<button>Undo</button>' : ''}`; t.hidden = false; if (undo) t.lastChild.onclick = () => { t.hidden = true; undo(); }; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, undo ? 6000 : 3000); ($('#sheet').open ? $('#sheet') : document.body).append(t); }
const sheet = (title, html) => { const d = $('#sheet'); document.body.append($('#toast')); d.innerHTML = `<div class="top"><h2>${esc(title)}</h2><button class="ico" data-do="close" aria-label="Close"><svg class="ic" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div><div class="body">${html}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0; return d; };
const shut = () => { document.body.append($('#toast')); $('#sheet').close(); };
const save = async (store, v) => { const l = S[store], k = l.findIndex(x => x.id === v.id); try { await put(store, v); } catch (e) { toast(/quota/i.test(e?.name) ? 'This phone is out of storage. Free some space and try again.' : 'That could not be saved'); throw e; } k < 0 ? l.push(v) : l[k] = v; dirty(); };
const drop = async (store, id) => { await del(store, id); S[store] = S[store].filter(x => x.id !== id); dirty(); };

// ---- adding photos
// ---- example clothes, to try the app before photographing anything
const EXAMPLES = { skirt: 'midiskirt', pants: 'trousers', sweater: 'jumper', shirt: 'shirt', tshirt: 'tshirt', dress: 'dress', jacket: 'jacket', shoes: 'sneakers' };
const exLink = () => `<button class="b q" data-do="examples">Try with 80 example clothes</button>`;
const oldEx = () => S.items.some(i => /\.jpg$/.test(i.sample || '')); // the first, plainer set
async function examples() {
  const old = oldEx(); shut(); if (S.items.some(i => i.sample) && !old || busy) return; status('Getting the example clothes', 0);
  const list = Object.entries(EXAMPLES).flatMap(([k, type]) => Array.from({ length: 10 }, (_, n) => ({ url: `examples/${k}-${n}.webp`, type }))); let n = 0;
  const files = await Promise.all(list.map(async e => { try { const r = await fetch(e.url); if (!r.ok) throw 0; const b = await r.blob(); status('Getting the example clothes', ++n / list.length); return Object.assign(new File([b], 'example.webp', { type: 'image/webp' }), { example: e.type, src: e.url }); } catch { return null; } }));
  const ok = files.filter(Boolean); if (!ok.length) { status(''); return toast('The examples need an internet connection'); }
  if (old) { if (ok.length < list.length) { status(''); return toast('Could not get all the new examples. Try again on a better connection'); } await noExamples(null, true); }
  adding = 'closet'; await addFiles(ok);
}
async function noExamples(_, swap) { // ratings carry their own description of the outfit, so what the app learned survives
  const it = S.items.filter(i => i.sample), ids = new Set(it.map(i => i.id)), out = S.outfits.filter(o => o.itemIds.some(x => ids.has(x)));
  const as = out.map(o => ({ id: uid(), itemIds: o.itemIds, why: o.fav && o.why || [], piece: null, pairs: pairsOf(pieces(o)), created: o.created })); for (const v of as) await save('likes', v);
  for (const v of [...S.likes, ...S.nos].filter(v => !v.pairs && v.itemIds.every(item))) await save(S.likes.includes(v) ? 'likes' : 'nos', { ...v, pairs: pairsOf(pieces(v)) });
  for (const [s, l] of [['items', it], ['outfits', out]]) for (const x of l) await drop(s, x.id);
  S.lock.clear(); S.deck = null; S.fb = null; shut(); render(); if (!swap) toast('Example clothes removed', async () => { for (const v of as) await drop('likes', v.id); for (const [s, l] of [['items', it], ['outfits', out]]) for (const x of l) await save(s, x); S.deck = null; render(); });
}

let adding = 'closet', busy = 0, reading = false;
const status = (t, p) => { const s = $('#status'); s.hidden = !t; if (t) s.innerHTML = `${esc(t)}${p !== undefined ? `<i><b style="width:${Math.round(p * 100)}%"></b></i>` : ''}`; };
async function addFiles(files) {
  files = [...files].filter(f => !f.type || f.type.startsWith('image/')); if (!files.length) return; const to = adding; let bad = 0, last; busy++; navigator.storage?.persist?.();
  for (const [n, f] of files.entries()) { status(`Adding photo ${n + 1} of ${files.length}`, n / files.length);
    try { const p = await readPhoto(f); last = { id: uid(), ...p, useCut: !!p.cut, type: 'tshirt', pattern: 'plain', form: 0, warm: 0, emb: null, check: true, name: '', status: to, created: Date.now(), ...(f.example && { sample: f.src, type: f.example, form: typeOf(f.example).form, warm: typeOf(f.example).warm }) }; await save('items', last); if (S.tab === (to === 'maybe' ? 'shop' : 'closet')) render(true); } catch (e) { console.warn(e); bad++; } }
  busy--; status(''); S.deck = null; if (bad) toast(`${bad} photo${bad > 1 ? 's' : ''} could not be opened`);
  if (!ai.asked) offer(); else { await readAll(); if (last && files.length === 1) { if (to === 'maybe') report(last.id); else edit(last.id); } }
}
async function readAll() { // give every new piece its fingerprint and tags
  if (reading || !ai.on) return; reading = true; const err = [];
  ai.onprogress = (a, b) => a >= b ? status('Starting the style model') : status(`Getting the style model, ${Math.round(a / 1e6)} of ${Math.round(b / 1e6)} MB`, a / b);
  try { for (;;) { const left = S.items.filter(i => !i.emb && !err.includes(i.id)); if (!left.length) break; const i = left[0]; status(`Looking at your clothes, ${left.length} to go`);
      let emb; try { emb = await ask(i.photo); } catch (e) { console.warn(e); err.push(i.id); if (err.length > 1 || !S.items.some(x => x.emb)) { toast('The style model did not start. You can fill in details yourself and retry in settings.'); break; } continue; }
      const now = item(i.id); if (!now) continue; const t = await tags(emb); await save('items', { ...now, emb, ...(now.edited ? {} : { type: t.type, pattern: t.pattern, form: t.form, warm: t.warm, colors: t.worn ? dropSkin(i.colors) : i.colors, check: t.sure < .8 }) });
      if (['closet', 'shop'].includes(S.tab) && !$('#sheet').open) render(true); } }
  finally { reading = false; S.deck = null; status(''); if (S.tab !== 'ideas' || !$('#sheet').open) render(true); }
}
const offer = () => sheet('Let the app recognise your clothes', `<p>A small fashion model can run right here on your phone. It sees what each piece is, finds pieces that look alike, and learns from the outfits you save.</p><p>It is a one-time download of about 115 MB, so use wifi. Your photos are never uploaded.</p>${ai.crashed ? '<p>Last time it stopped while starting. Closing other apps first can help.</p>' : ''}<div class="row eq"><button class="b q" data-do="ai-off">Not now</button><button class="b" data-do="ai-on">Download</button></div>`);

// ---- one outfit photo, several pieces
const ONE = { top: 'Top', bottom: 'Trousers or skirt', dress: 'Dress', layer: 'Jacket or cardigan', shoes: 'Shoes', bag: 'Bag', extra: 'Extra' }, FIRST = { top: 'tshirt', bottom: 'trousers', dress: 'dress', layer: 'jacket', shoes: 'sneakers', bag: 'handbag', extra: 'scarf' };
const showing = q => $('#sheet').open && $(q);
let P; // the photo being split: { pic, url, list, at, state, from, found }
async function startSplit(file, from) {
  let bmp; try { bmp = await createImageBitmap(file); } catch { return toast('This photo could not be opened'); }
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  if (P) URL.revokeObjectURL(P.url); const pic = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); P = { c, pic, url: URL.createObjectURL(pic), list: [], at: -1, state: finder.on ? 'busy' : 'ask', from };
  drawSplit(); if (finder.on) await find();
}
async function find() { const me = P; me.state = 'busy'; me.msg = 'Looking for the pieces'; drawSplit(); rest();
  try { const l = await findPieces(me.pic, (a, b) => { me.msg = a >= b ? 'Looking for the pieces' : `Getting the piece finder, ${Math.round(a / 1e6)} of ${Math.round(b / 1e6)} MB`; const m = $('#sp-msg'); if (m && P === me) m.textContent = me.msg; });
    if (P !== me) return; me.list.push(...l); me.state = 'done'; me.at = me.list.length ? 0 : -1; }
  catch (e) { console.warn(e); if (P !== me) return; me.state = 'failed'; }
  if (showing('#sp')) drawSplit(); }
function drawSplit() { const p = P.list[P.at], n = P.list.length;
  const say = { ask: 'The app can find the pieces for you. That needs one extra download of about 60 MB, so use wifi. The photo stays on this phone. You can also mark them yourself.', failed: 'The piece finder did not start. You can mark the pieces yourself.', done: n ? 'Check the boxes. Tap one to move it, or drag its corners.' : 'No clothes found. Mark each piece with a box.', busy: '' }[P.state];
  sheet('Pieces in this photo', `<div id="sp" style="display:grid;gap:14px"><div class="spw"><img src="${P.url}" alt="Your outfit photo"></div>${P.state === 'busy' ? `<p id="sp-msg" role="status">${esc(P.msg || 'Looking for the pieces')}</p>` : `<p>${say}</p>`}${P.state === 'ask' ? '<button class="b" data-do="sp-find">Find the pieces for me</button>' : ''}
${p ? `<div class="two" style="align-items:end"><label>Piece ${P.at + 1}<select id="sp-kind">${Object.entries(ONE).map(([k, l]) => `<option value="${k}" ${k === p.kind ? 'selected' : ''}>${l}</option>`).join('')}</select></label><button class="b q" data-do="sp-del">Remove this box</button></div>` : ''}
<div class="row eq">${P.state === 'busy' ? '' : '<button class="b q" data-do="sp-add">Add a box</button>'}${n ? `<button class="b" data-do="sp-next">Next</button>` : ''}</div></div>`);
  boxEditor($('.spw'), P.list, P.at, i => { P.at = i; const y = $('#sheet').scrollTop; drawSplit(); $('#sheet').scrollTop = y; }); }
async function cutPieces() { // every box becomes a piece, read like any other photo
  const me = P; me.state = 'done'; sheet('Reading the pieces', '<p id="sp-msg" role="status">One moment</p>'); const out = [];
  if (ai.on) ai.onprogress = (a, b) => { const m = $('#sp-msg'); if (m && a < b) m.textContent = `Getting the style model, ${Math.round(a / 1e6)} of ${Math.round(b / 1e6)} MB`; };
  for (const [n, q] of me.list.entries()) { const m = showing('#sp-msg'); if (!m || P !== me) return; m.textContent = `Piece ${n + 1} of ${me.list.length}`;
    const { width: W, height: H } = me.c, g = .015, a = Math.max(0, q.b[0] - g) * W, b = Math.max(0, q.b[1] - g) * H, w = Math.min(1, q.b[2] + g) * W - a, h = Math.min(1, q.b[3] + g) * H - b, c = Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) }); c.getContext('2d').drawImage(me.c, a, b, w, h, 0, 0, c.width, c.height);
    const r = await readPhoto(await new Promise(k => c.toBlob(k, 'image/jpeg', .92))), t0 = typeOf(q.type && typeOf(q.type).slot === q.kind ? q.type : FIRST[q.kind]);
    let i = { id: uid(), ...r, useCut: !!r.cut, type: t0.id, pattern: 'plain', form: t0.form, warm: t0.warm, emb: null, check: true, name: '', status: 'closet', created: Date.now() + n };
    if (ai.on) try { const emb = await ask(i.photo), t = await tags(emb, !q.set && ['top', 'layer'].includes(q.kind) ? ['top', 'layer'] : [q.kind]); i = { ...i, emb, type: t.type, pattern: t.pattern, form: t.form, warm: t.warm, colors: t.worn ? dropSkin(i.colors) : i.colors, check: t.sure < .8 }; } catch (e) { console.warn(e); }
    const dot = (x, y) => x.reduce((s, v, k) => s + v * y[k], 0);
    const own = closet().filter(o => o.id !== me.from && slotOf(o) === slotOf(i) && /skirt/.test(o.type) === /skirt/.test(i.type)).map(o => ({ o, v: i.emb && o.emb ? dot(i.emb, o.emb) : o.type === i.type ? .7 : 0, d: i.colors[0] && o.colors[0] ? dE(i.colors[0].hex, o.colors[0].hex) : 99 })).filter(x => x.v > .66 && x.d < 24).sort((x, y) => y.v - y.d / 200 - x.v + x.d / 200).slice(0, 3).map(x => x.o);
    out.push({ i, own, use: null }); }
  if (P !== me || !showing('#sp-msg')) return; me.out = out; drawPieces(); }
function drawPieces() { const l = P.out, fresh = l.filter(x => !x.use).length;
  sheet('Are these right?', `${l.map((x, n) => `<div class="spi">${ph(x.i)}<div><h3>${esc(x.use ? nameOf(item(x.use)) : autoName(x.i))}</h3>${x.own.length ? `<p class="sm">Do you already have this one?</p><div class="strip"><button class="pc" data-do="sp-use" data-id="${n}:" aria-pressed="${!x.use}">${ph(x.i)}<span class="n">New piece</span></button>${x.own.map(o => `<button class="pc" data-do="sp-use" data-id="${n}:${esc(o.id)}" aria-pressed="${x.use === o.id}">${ph(o)}<span class="n">${esc(nameOf(o))}</span></button>`).join('')}</div>` : '<p class="sm">New in your closet. You can change the details later.</p>'}</div></div>`).join('')}
<div class="row eq"><button class="b q" data-do="sp-back">Back</button><button class="b" data-do="sp-save">${l.length > 1 ? 'Save outfit' : 'Save piece'}${fresh ? ` and add ${fresh}` : ''}</button></div>`); }
async function savePieces() { const l = P.out, from = P.from, add = l.filter(x => !x.use).map(x => x.i), ids = [...new Set(l.map(x => x.use || x.i.id))];
  for (const i of add) await save('items', i); const old = from && item(from); if (old) { await drop('items', from); S.lock.delete(from); }
  const same = S.outfits.find(o => sig(o.itemIds) === sig(ids)), v = ids.length < 2 || same ? null : { id: uid(), itemIds: ids, name: '', note: '', from: 'her', worn: [], created: Date.now() }; if (v) await save('outfits', v);
  URL.revokeObjectURL(P.url); P = null; S.deck = null; S.oview = 'saved'; shut(); go(ids.length > 1 ? 'outfits' : 'closet'); if (v || same) outfit((v || same).id);
  toast([same ? 'You already had this outfit' : v ? 'Outfit saved' : '', add.length ? `${add.length} piece${add.length > 1 ? 's' : ''} added` : ''].filter(Boolean).join(', ') || 'Saved', async () => { if (v) await drop('outfits', v.id); for (const i of add) await drop('items', i.id); if (old) await save('items', old); S.deck = null; shut(); render(); });
  if (!ai.asked) setTimeout(() => $('#sheet').open || offer(), 7000); }

// ---- sheets
let E; // piece being edited
function edit(id) { const i = item(id); if (!i) return; E = { ...i, colors: i.colors.map(c => ({ ...c })) }; drawEdit(); }
function drawEdit() { const i = E, near = i.colors[0] && colorName(i.colors[0].hex);
  const used = S.outfits.filter(o => o.itemIds.includes(i.id));
  sheet(i.status === 'maybe' ? 'Possible buy' : 'Piece', `<span class="ph big"><img src="${src(i)}" alt="${esc(nameOf(i))}"></span>${i.cut ? `<label class="ck"><input type="checkbox" id="e-cut" ${i.useCut ? 'checked' : ''}>Cut out the background</label>` : ''}
<label>Name<input id="e-name" value="${esc(i.name)}" placeholder="${esc(autoName(i))}"></label>
<div class="two"><label>Type<select id="e-type">${SLOTS.map(([s, l]) => `<optgroup label="${l}">${TYPES.filter(t => t.slot === s).map(t => `<option value="${t.id}" ${t.id === i.type ? 'selected' : ''}>${t.label}</option>`).join('')}</optgroup>`).join('')}</select></label>
<label>Pattern<select id="e-pattern">${PATTERNS.map(p => `<option value="${p.id}" ${p.id === i.pattern ? 'selected' : ''}>${p.label}</option>`).join('')}</select></label>
<label>Dress level<select id="e-form">${FORM.map((l, k) => `<option value="${k}" ${k === i.form ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
<label>Weather<select id="e-warm">${WARM.map((l, k) => `<option value="${k}" ${k === i.warm ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
<div class="f"><span>Main colour: <span id="e-cn">${esc(near || 'not set')}</span></span><div class="sw">${PALETTE.map(([n, h]) => `<button data-do="color" data-id="${h}" aria-label="${n}" title="${n}" aria-pressed="${n === near}"><i style="background:${h}"></i></button>`).join('')}</div></div>
<label>Note<input id="e-note" value="${esc(i.note)}" placeholder="Brand, size, price"></label>
<button class="b" data-do="save-item">Save</button>${i.status === 'closet' ? `<button class="b q" data-do="split" data-id="${esc(i.id)}">More than one piece in this photo? Split it</button><button class="b q" data-do="around" data-id="${esc(i.id)}">Find outfits with this</button>` : ''}
${used.length ? `<div><h3>In ${used.length} saved outfit${used.length > 1 ? 's' : ''}</h3><div class="strip" style="margin-top:8px">${used.map(o => `<button class="pc" style="width:120px" data-do="outfit" data-id="${esc(o.id)}">${look(pieces(o))}</button>`).join('')}</div></div>` : ''}<button class="b r" data-do="del-item">Remove this piece</button>`); }
const pull = () => { if (!$('#e-name')) return; E.name = $('#e-name').value.trim(); E.note = $('#e-note').value.trim(); E.type = $('#e-type').value; E.pattern = $('#e-pattern').value; E.form = +$('#e-form').value; E.warm = +$('#e-warm').value; if ($('#e-cut')) E.useCut = $('#e-cut').checked; };
function outfit(id) { const o = S.outfits.find(x => x.id === id); if (!o) return; const p = pieces(o); S.open = id;
  sheet('Outfit', `<div style="max-width:380px;width:100%;margin:auto">${look(p)}</div><div id="o-fav" class="fb">${heart(o)}</div><label>Name<input id="o-name" value="${esc(o.name)}" placeholder="Friday dinner"></label><label>Note<input id="o-note" value="${esc(o.note)}" placeholder="Tuck the shirt in"></label><p class="sm">${worn(o)}</p><div class="row eq"><button class="b q" data-do="edit-outfit">Change pieces</button><button class="b" data-do="wore">Wore it today</button></div><div class="strip">${p.map(i => card(i)).join('')}</div><button class="b r" data-do="del-outfit">Delete outfit</button>`);
  for (const k of ['name', 'note']) $('#o-' + k).onchange = async e => { await save('outfits', { ...S.outfits.find(x => x.id === id), [k]: e.target.value.trim() }); if (S.tab === 'outfits') render(true); }; }
// change the open outfit without losing a name or note that is still being typed
const patch = async f => { const o = S.outfits.find(x => x.id === S.open), v = { ...o, name: $('#o-name').value.trim(), note: $('#o-note').value.trim(), ...f(o) }; await save('outfits', v); S.deck = null; if (S.tab === 'outfits') render(true); if ($('#o-fav') && S.open === v.id) $('#o-fav').innerHTML = heart(v); };
let B; // outfit being built
function build(o) { B = { id: o?.id, ids: new Set(o?.itemIds || []), slot: 'top' }; const d = sheet(o ? 'Change pieces' : 'New outfit', '<div id="bld" style="display:grid;gap:12px"></div>'); drawBuild(); return d; }
function drawBuild() { const p = [...B.ids].map(item).filter(Boolean), st = stylist(), r = st.score(p), have = SLOTS.filter(([s]) => closet().some(i => slotOf(i) === s)); if (!have.some(h => h[0] === B.slot)) B.slot = have[0][0];
  const rest = p.filter(i => slotOf(i) !== B.slot), fit = i => rest.length ? rest.reduce((s, x) => s + st.pair(i, x).s, 0) / rest.length : 0;
  const l = closet().filter(i => slotOf(i) === B.slot).map(i => [i, fit(i)]).sort((a, b) => b[1] - a[1]);
  $('#bld').innerHTML = `<div class="tray"><div class="strip">${p.map(i => card(i, { do: 'pick' })).join('') || '<p style="padding:24px 0">Pick a first piece. The rest is then sorted by how well it goes with it.</p>'}</div>${p.length > 1 ? `<p><b>${grade(r.s)}</b>${r.reasons[0] ? `. ${esc(r.reasons[0])}` : ''}</p>` : ''}<div class="row eq"><button class="b" data-do="save-build" ${p.length > 1 ? '' : 'disabled'}>Save outfit</button></div></div>${chips(have, B.slot, 'bslot')}<div class="grid">${l.map(([i, s], k) => card(i, { do: 'pick', on: B.ids.has(i.id), tag: rest.length && k < 3 && s > .76 ? 'Best fit' : '' })).join('')}</div>`; showChip($('#bld')); }
function report(id) { const i = item(id); if (!i) return; const r = stylist().shop(i), n = r.good.length; S.open = id;
  const v = !r.total ? 'Add your own clothes first to compare' : r.twins.length ? 'You own something very similar' : r.share > .5 ? 'Easy to wear with what you own' : r.share > .2 ? 'It has some good partners' : 'Hard to match with what you own';
  sheet(nameOf(i), `<span class="ph big"><img src="${src(i)}" alt=""></span><div class="verdict"><h2>${v}</h2>${r.total ? `<p><b>${n}</b>of ${r.total} pieces go well with it</p><div class="bar"><i style="width:${r.share * 100}%"></i></div>` : ''}</div>
${r.twins.length ? `<div><h3>Already in your closet</h3><div class="strip" style="margin-top:8px">${r.twins.map(x => card(x)).join('')}</div></div>` : ''}
${r.outfits.length ? `<div><h3>Outfits you could make</h3><div class="looks" style="margin-top:8px">${r.outfits.map(o => `<div>${look(o.items)}<span class="sm">${grade(o.s)}</span></div>`).join('')}</div></div>` : ''}
${n ? `<div><h3>Best partners</h3><div class="strip" style="margin-top:8px">${r.good.slice(0, 12).map(x => card(x.i)).join('')}</div></div>` : ''}
<div class="row eq"><button class="b q" data-do="fix" data-id="${esc(id)}">Fix details</button><button class="b" data-do="bought">I bought it</button></div><button class="b r" data-do="del-item">Not buying it</button>`); }
async function settings() { let u = ''; try { const e = await navigator.storage.estimate(); u = `${Math.round(e.usage / 1e6)} MB used on this phone, model included.`; } catch {}
  sheet('Settings and backup', `<div><h3>Backup</h3><p>Everything lives only on this phone. Save a backup file now and then, for example to iCloud Drive or Google Drive. Deleting the app deletes the closet.</p></div><div class="row eq"><button class="b" data-do="backup">Save a backup</button><button class="b q" data-do="restore">Restore one</button></div><div><h3>Example clothes</h3><p>${S.items.some(i => i.sample) ? 'Removing them also removes outfits made with them. Your own clothes stay, and so does what the app learned about your taste.' : 'Load 80 pieces to try things out. You can remove them in one go.'}</p></div>${S.items.some(i => i.sample) ? (oldEx() ? '<button class="b" data-do="examples">Swap for the new example clothes</button>' : '') + '<button class="b q" data-do="no-examples">Remove example clothes</button>' : exLink()}<div><h3>Style model</h3><p>${ai.on ? `On. ${S.items.filter(i => i.emb).length} of ${S.items.length} pieces recognised.` : 'Off. Matching uses colours and the details you fill in.'}</p></div><button class="b q" data-do="${ai.on && S.items.every(i => i.emb) ? 'ai-off' : 'ai-on'}">${ai.on ? S.items.every(i => i.emb) ? 'Turn off' : 'Try again' : 'Turn on (about 115 MB)'}</button><p class="sm">${u} ${S.outfits.length} outfits saved, ${S.likes.length + S.nos.length} ideas rated.</p>`); }

// ---- backup
const b64 = b => b && new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const blob = u => { if (!u) return null; const [h, d] = u.split(','); return new Blob([Uint8Array.from(atob(d), c => c.charCodeAt(0))], { type: h.slice(5).split(';')[0] }); };
async function backup() { toast('Packing your closet'); const parts = ['{"app":"wardrobe","v":1,"items":['];
  for (const [n, i] of S.items.entries()) parts.push((n ? ',' : '') + JSON.stringify({ ...i, photo: await b64(i.photo), cut: await b64(i.cut), emb: i.emb && [...i.emb].map(v => +v.toFixed(5)) }));
  parts.push(`],"outfits":${JSON.stringify(S.outfits)},"nos":${JSON.stringify(S.nos)},"likes":${JSON.stringify(S.likes)}}`); const d = new Date(), f = new File(parts, `wardrobe-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}.json`, { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
  if (/iP(hone|ad)/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) { sheet('Your backup is ready', '<button class="b" id="shr">Choose where to save it</button>'); $('#shr').onclick = () => navigator.share({ files: [f] }).then(shut).catch(e => e.name !== 'AbortError' && a.click()); }
  else { a.click(); toast('Backup saved'); } }
async function restore(f) { let j; try { j = JSON.parse(await f.text()); if (j.app !== 'wardrobe') throw 0; } catch { return toast('That is not a wardrobe backup'); }
  try { for (const i of j.items) await save('items', { ...i, photo: blob(i.photo), cut: blob(i.cut), emb: i.emb && Float32Array.from(i.emb) }); for (const s of ['outfits', 'nos', 'likes']) for (const o of j[s] || []) await save(s, o); } catch { return; }
  S.deck = null; shut(); render(); toast(`Restored ${j.items.length} pieces and ${j.outfits.length} outfits`); }

const pickFiles = to => { adding = to; const f = $('#files'); f.multiple = to === 'closet'; f.value = ''; f.click(); };
const vote = async good => { const o = S.deck[S.at]; S.fb = { store: good ? 'likes' : 'nos', good, id: uid(), itemIds: o.items.map(i => i.id), why: [], piece: null, pairs: pairsOf(o.items), created: Date.now() }; await keepVote(); render(true); };
const keepVote = async () => { const { store, good, ...v } = S.fb; await save(store, v); };
const step = () => { // after a rating the ideas still to come are scored again; after five the whole set is rebuilt
  const rated = S.fb; S.fb = null; S.at++; S.fresh = false; if (rated && ++S.votes >= 5) S.deck = null;
  else if (rated && S.deck) { const st = stylist(), rest = S.deck.slice(S.at), re = rest.filter(o => !o.other).map(o => ({ ...o, ...st.score(o.items) })).sort((a, b) => b.s - a.s); S.deck = [...S.deck.slice(0, S.at), ...rest.map(o => o.other ? o : re.shift())]; }
  render(); };
const DO = {
  add: () => pickFiles('closet'), addmaybe: () => pickFiles('maybe'), close: shut, settings, examples, 'no-examples': noExamples, backup, restore: () => $('#restore').click(), item: id => { const i = item(id); i?.status === 'maybe' ? report(id) : edit(id); }, fix: edit, report, outfit,
  slot: k => { S.slot = k; render(); }, 
  'ai-on': () => { ai.clear(); ai.on = true; shut(); readAll(); }, 'ai-off': () => { ai.on = false; shut(); render(); },
  color: h => { pull(); E.colors = [{ hex: h, share: .8 }, ...E.colors.slice(1)]; const n = colorName(h); $('#e-cn').textContent = n; $('#e-name').placeholder = autoName(E); document.querySelectorAll('.sw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === h)); },
  'save-item': async () => { pull(); const cur = item(E.id); await save('items', { ...E, emb: E.emb || cur?.emb, check: false, edited: true }); S.deck = null; if (E.status === 'maybe') { render(true); return report(E.id); } shut(); render(true); toast('Saved'); },
  'del-item': async () => { const id = $('#e-name') ? E.id : S.open, old = item(id), outs = S.outfits; await drop('items', id); S.lock.delete(id); S.deck = null; shut(); render(true); toast(`${nameOf(old)} removed`, async () => { await save('items', old); S.deck = null; render(true); }); },
  around: id => { S.lock = new Set([id]); S.season = S.occasion = 'any'; S.deck = null; S.fresh = false; shut(); go('ideas'); },
  bought: async () => { await save('items', { ...item(S.open), status: 'closet' }); S.deck = null; shut(); render(); toast('Added to your closet'); },
  keep: id => { S.lock.has(id) ? S.lock.delete(id) : S.lock.add(id); S.fresh = true; if (!S.lock.size) S.fresh = false; render(true); },
  unkeep: () => { S.lock.clear(); S.deck = null; render(); }, mix: () => { S.deck = null; S.fresh = false; render(); }, next: step,
  yes: async () => { const o = S.deck[S.at], v = { id: uid(), itemIds: o.items.map(i => i.id), name: '', note: '', from: 'idea', worn: [], created: Date.now() }; await save('outfits', v); const at = S.at, deck = S.deck; S.fb = { good: true }; step(); toast('Saved to outfits', async () => { await drop('outfits', v.id); S.deck = deck; S.at = at; render(); }); },
  no: () => vote(false), like: () => vote(true), taste, liked, oview: k => { S.oview = k; render(); },
  why: async k => { const v = S.fb, on = v.why.includes(k); v.why = on ? v.why.filter(x => x !== k) : [...v.why.filter(x => k !== 'today' && x !== 'today' && !(k === 'dressy' && x === 'casual') && !(k === 'casual' && x === 'dressy')), k]; await keepVote(); render(true); },
  blame: async id => { S.fb.piece = S.fb.piece === id ? null : id; await keepVote(); render(true); },
  unvote: async () => { const v = S.fb; S.fb = null; await drop(v.store, v.id); render(true); },
  forget: async () => { const old = { likes: S.likes, nos: S.nos }; for (const k in old) for (const x of old[k]) await drop(k, x.id); S.deck = null; S.fb = null; shut(); render(); toast('Ratings forgotten', async () => { for (const k in old) for (const x of old[k]) await save(k, x); S.deck = null; render(); }); },
  promote: async () => { const o = S.likes.find(x => x.id === S.open); await save('outfits', { id: uid(), itemIds: o.itemIds, name: '', note: '', from: 'idea', worn: [], created: Date.now() }); await drop('likes', o.id); S.oview = 'saved'; S.deck = null; shut(); render(); toast('Saved to outfits'); },
  unlike: async () => { const o = S.likes.find(x => x.id === S.open); await drop('likes', o.id); S.deck = null; shut(); render(true); toast('Removed from liked ideas', async () => { await save('likes', o); render(true); }); },
  newoutfit: () => sheet('New outfit', `<button class="b" data-do="fromphoto">Start from an outfit photo</button><p class="sm">The app finds the separate pieces, adds them to the closet and saves the outfit. Clothes laid out flat with some space between them work best.</p>${closet().length > 1 ? '<button class="b q" data-do="build">Pick from my closet</button>' : ''}`),
  fromphoto: () => $('#onefile').click(), split: id => startSplit(item(id).photo, id), 'sp-find': find, 'sp-next': cutPieces, 'sp-back': () => drawSplit(), 'sp-save': savePieces,
  'sp-add': () => { const n = P.list.length % 4; P.list.push({ b: [.25 + n * .05, .25 + n * .05, .65 + n * .05, .6 + n * .05], kind: ['top', 'bottom', 'shoes', 'layer', 'bag'].find(k => !P.list.some(x => x.kind === k)) || 'extra' }); P.at = P.list.length - 1; drawSplit(); },
  'sp-del': () => { P.list.splice(P.at, 1); P.at = Math.min(P.at, P.list.length - 1); drawSplit(); }, 'sp-use': k => { const [n, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)]; P.out[+n].use = id || null; const y = $('#sheet').scrollTop; drawPieces(); $('#sheet').scrollTop = y; },
  build: () => build(), 'edit-outfit': () => build(S.outfits.find(o => o.id === S.open)), bslot: k => { B.slot = k; drawBuild(); },
  pick: id => { const s = slotOf(item(id)); if (B.ids.has(id)) B.ids.delete(id); else { if (!['layer', 'extra'].includes(s)) [...B.ids].forEach(x => item(x) && slotOf(item(x)) === s && B.ids.delete(x)); B.ids.add(id); } drawBuild(); },
  'save-build': async () => { const ids = [...B.ids].filter(item), old = S.outfits.find(o => o.id === B.id), twin = S.outfits.find(o => o.id !== B.id && sig(o.itemIds) === sig(ids)); if (twin) return toast('You already saved this outfit');
    const v = old ? { ...old, itemIds: ids } : { id: uid(), itemIds: ids, name: '', note: '', from: 'her', worn: [], created: Date.now() }; await save('outfits', v); S.deck = null; go('outfits'); outfit(v.id); toast('Outfit saved'); },
  fav: () => patch(o => ({ fav: !o.fav, why: [] })), favwhy: k => patch(o => ({ why: o.why?.includes(k) ? o.why.filter(x => x !== k) : [...(o.why || []), k] })),
  wore: async () => { const o = S.outfits.find(x => x.id === S.open), w = o.worn || [], today = new Date().toDateString(); if (w.some(d => new Date(d).toDateString() === today)) return toast('Already marked for today'); await save('outfits', { ...o, worn: [...w, Date.now()] }); render(true); outfit(o.id); toast('Marked as worn today'); },
  'del-outfit': async () => { const o = S.outfits.find(x => x.id === S.open); await drop('outfits', o.id); S.deck = null; shut(); render(true); toast('Outfit deleted', async () => { await save('outfits', o); S.deck = null; render(true); }); },
};
document.addEventListener('click', e => { const n = e.target.closest('nav [data-tab]'); if (n) return go(n.dataset.tab); const b = e.target.closest('[data-do]'); if (b && !b.disabled) Promise.resolve(DO[b.dataset.do]?.(b.dataset.id)).catch(console.warn); });
document.addEventListener('change', e => { if (e.target.id === 'f-season' || e.target.id === 'f-occasion') { S[e.target.id.slice(2)] = e.target.value; S.fb = null; S.deck = null; return render(); } if (e.target.id === 'sp-kind') { const p = P.list[P.at]; p.kind = e.target.value; p.set = true; return; } if (e.target.id === 'e-type') { const t = typeOf(e.target.value); $('#e-form').value = t.form; $('#e-warm').value = t.warm; pull(); $('#e-name').placeholder = autoName(E); } });
document.addEventListener('input', e => { if (e.target.id !== 'q') return; S.q = e.target.value; const t = document.createElement('div'); t.innerHTML = VIEW.closet(); $('#list').replaceWith(t.querySelector('#list')); });
document.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { adding = S.tab === 'shop' ? 'maybe' : 'closet'; shut(); addFiles(f); } });
$('#onefile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) startSplit(f); }; $('#files').onchange = e => addFiles(e.target.files); $('#restore').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); };
$('#sheet').addEventListener('click', e => e.target.id === 'sheet' && shut());
$('#sheet').addEventListener('close', () => { if (!$('#sheet').open) { if (P?.state === 'busy') finder.stop(); document.body.append($('#toast')); $('#sheet').replaceChildren(); } });
try { [S.items, S.outfits, S.nos, S.likes] = await Promise.all(['items', 'outfits', 'nos', 'likes'].map(all)); render(); if (ai.crashed && ai.on) { ai.on = false; offer(); } else if (S.items.some(i => !i.emb)) ai.asked ? readAll() : offer(); }
catch (e) { console.error(e); $('#view').innerHTML = e.message === 'blocked' ? '<p>The app was updated. Close its other tabs and open it again.</p>' : '<p>The closet could not be opened. Private browsing can block storage, so open this page in a normal window.</p>'; }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
