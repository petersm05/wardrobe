import { TYPES, PATTERNS, SLOTS, typeOf } from './labels.js';
import { Stylist, PALETTE, colorName, slotOf, sig, dropSkin } from './engine.js';
import { readPhoto } from './photo.js'; import { ai, ask, tags } from './ai.js'; import { all, put, del, uid } from './db.js';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const S = { items: [], outfits: [], nos: [], tab: 'closet', slot: 'all', q: '', season: 'any', occasion: 'any', lock: new Set(), deck: null, at: 0 };
const FORM = ['Casual', 'Smart', 'Dressy'], WARM = ['Warm weather', 'All year', 'Cold weather'];
const item = id => S.items.find(i => i.id === id), pieces = o => o.itemIds.map(item).filter(Boolean), closet = () => S.items.filter(i => i.status === 'closet'), maybes = () => S.items.filter(i => i.status === 'maybe');
let sty; const stylist = () => sty ||= new Stylist(S.items, S.outfits, S.nos), dirty = () => { sty = null; };
const urls = new Map(), src = i => { const b = i.useCut && i.cut || i.photo, u = urls.get(i.id); if (u?.b === b) return u.u; if (u) URL.revokeObjectURL(u.u); const n = URL.createObjectURL(b); urls.set(i.id, { b, u: n }); return n; };
const autoName = i => { const c = i.colors[0] && colorName(i.colors[0].hex), p = i.pattern !== 'plain' && PATTERNS.find(x => x.id === i.pattern).label.toLowerCase(); return [c, p, typeOf(i.type).label.toLowerCase()].filter(Boolean).join(' ').replace(/^./, m => m.toUpperCase()); };
const nameOf = i => i.name || (i.emb || i.edited || i.sample ? autoName(i) : 'New piece');
const ph = i => `<span class="ph"><img class="${i.useCut && i.cut ? 'cut' : ''}" src="${src(i)}" alt="" loading="lazy"></span>`;
const titleOf = o => o.name || pieces(o).filter(i => ['top', 'bottom', 'dress'].includes(slotOf(i))).map((i, k) => k ? nameOf(i).toLowerCase() : nameOf(i)).join(', ') || 'Outfit';
const card = (i, o = {}) => `<button class="pc" data-do="${o.do || 'item'}" data-id="${esc(i.id)}" ${o.on !== undefined ? `aria-pressed="${o.on}"` : ''}>${ph(i)}${o.tag ? `<span class="tag" style="bottom:auto;top:6px">${esc(o.tag)}</span>` : ''}<span class="n">${esc(nameOf(i))}</span></button>`;
function look(list, keep) { // flat lay: main clothes left, the rest right
  const main = ['dress', 'top', 'bottom'], by = list.slice().sort((a, b) => SLOTS.findIndex(s => s[0] === slotOf(a)) - SLOTS.findIndex(s => s[0] === slotOf(b)));
  const L = by.filter(i => main.includes(slotOf(i))), R = by.filter(i => !main.includes(slotOf(i)));
  const p = i => keep ? `<button class="ph" data-do="keep" data-id="${esc(i.id)}" aria-pressed="${S.lock.has(i.id)}" aria-label="Keep ${esc(nameOf(i))}">${ph(i).replace(/^<span class="ph">|<\/span>$/g, '')}</button>` : ph(i);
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
    $('#title').textContent = 'Outfits'; $('#tools').innerHTML = closet().length > 1 ? '<button class="b" data-do="build">New outfit</button>' : '';
    const l = S.outfits.filter(o => pieces(o).length).sort((a, b) => b.created - a.created);
    if (!l.length) return `<div class="empty">${RAIL}<h2>Save the matches you love</h2><p>Every outfit you save also teaches the app your taste, so new ideas get closer to it.</p>${closet().length > 1 ? '<button class="b" data-do="build">Put one together</button>' : '<button class="b" data-do="add">Add clothes first</button>'}</div>`;
    return `<div class="looks">${l.map(o => `<button class="pc" data-do="outfit" data-id="${esc(o.id)}">${look(pieces(o))}<span class="n">${esc(titleOf(o))}</span><small>${worn(o)}</small></button>`).join('')}</div>`;
  },
  ideas() {
    $('#title').textContent = 'Ideas'; $('#tools').innerHTML = '';
    const c = closet(), can = c.some(i => slotOf(i) === 'dress') && c.length > 1 || c.some(i => slotOf(i) === 'top') && c.some(i => slotOf(i) === 'bottom');
    if (!can) return `<div class="empty">${RAIL}<h2>Ideas need a few clothes</h2><p>Add at least one top and one bottom, or a dress and shoes.</p><button class="b" data-do="add">Add clothes</button></div>`;
    if (!S.deck) { S.lock.forEach(id => item(id)?.status || S.lock.delete(id)); S.deck = stylist().ideas({ lock: [...S.lock].map(item).filter(Boolean), season: S.season, occasion: S.occasion }); S.at = 0; }
    const o = S.deck[S.at], bar = '<div class="tight">' + chips([['any', 'Any weather'], ['warm', 'Warm'], ['cold', 'Cold']], S.season, 'season') + chips([['any', 'Any occasion'], ['casual', 'Casual'], ['smart', 'Smart'], ['dressy', 'Dressy']], S.occasion, 'occasion') + '</div>';
    if (!o) return bar + `<div class="empty"><h2>${S.deck.length ? 'That was the whole set' : 'No new combinations here'}</h2><p>${S.deck.length ? 'Mix again for a fresh one.' : 'Loosen the filters or let go of a kept piece.'}</p><div class="row"><button class="b" data-do="mix">Mix again</button>${S.lock.size ? '<button class="b q" data-do="unkeep">Let go of kept pieces</button>' : ''}</div></div>`;
    return `${bar}<div class="idea in">${look(o.items, true)}<div><h2>${grade(o.s)}</h2><ul class="why">${o.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div><div class="row eq"><button class="b q" data-do="no">Not for me</button><button class="b" data-do="yes">Save outfit</button></div><div class="row sp"><span class="sm">${S.lock.size ? 'Ideas are built around what you keep' : 'Tap a piece to keep it'}</span><button class="b q" data-do="${S.lock.size && S.fresh ? 'mix' : 'next'}">${S.lock.size && S.fresh ? 'Change the rest' : 'Next idea'}</button></div></div>`;
  },
  shop() {
    $('#title').textContent = 'Shopping'; $('#tools').innerHTML = '<button class="b" data-do="addmaybe">Check an item</button>'; const m = maybes().sort((a, b) => b.created - a.created);
    if (!m.length) return `<div class="empty">${RAIL}<h2>Thinking of buying something?</h2><p>Add a photo from the fitting room or a screenshot from a web shop. You will see what it goes with in your own closet, and if you already own something like it.</p><button class="b" data-do="addmaybe">Check an item</button></div>`;
    const st = stylist(); return `<div class="looks">${m.map(i => { const r = st.shop(i); return `<button class="pc" data-do="report" data-id="${esc(i.id)}">${ph(i)}<span class="n">${esc(nameOf(i))}</span><small>Goes with ${r.good.length} of ${r.total}</small></button>`; }).join('')}</div>`;
  },
};
const grade = s => s >= .89 ? 'A great match' : s >= .81 ? 'A good match' : s >= .7 ? 'Worth a try' : 'A daring one';
const worn = o => { const n = o.worn?.length || 0; if (!n) return 'Not worn yet'; return `Worn ${n === 1 ? 'once' : n + ' times'}, last ${new Date(Math.max(...o.worn)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`; };
function render(keepScroll) { const v = $('#view'), y = v.scrollTop; v.innerHTML = VIEW[S.tab](); v.scrollTop = keepScroll ? y : 0; showChip(v); document.querySelectorAll('nav button').forEach(b => b.dataset.tab === S.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); }
const showChip = r => r.querySelectorAll('.chips').forEach(c => { const p = c.querySelector('[aria-pressed=true]'); if (p && p.offsetLeft + p.offsetWidth > c.clientWidth) c.scrollLeft = p.offsetLeft - 40; });
const go = t => { S.tab = t; render(); };
let tt; function toast(msg, undo) { const t = $('#toast'); t.innerHTML = `<p>${esc(msg)}</p>${undo ? '<button>Undo</button>' : ''}`; t.hidden = false; if (undo) t.lastChild.onclick = () => { t.hidden = true; undo(); }; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, undo ? 6000 : 3000); ($('#sheet').open ? $('#sheet') : document.body).append(t); }
const sheet = (title, html) => { const d = $('#sheet'); document.body.append($('#toast')); d.innerHTML = `<div class="top"><h2>${esc(title)}</h2><button class="ico" data-do="close" aria-label="Close"><svg class="ic" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div><div class="body">${html}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0; return d; };
const shut = () => { document.body.append($('#toast')); $('#sheet').close(); };
const save = async (store, v) => { const l = S[store], k = l.findIndex(x => x.id === v.id); try { await put(store, v); } catch (e) { toast(/quota/i.test(e?.name) ? 'This phone is out of storage. Free some space and try again.' : 'That could not be saved'); throw e; } k < 0 ? l.push(v) : l[k] = v; dirty(); };
const drop = async (store, id) => { await del(store, id); S[store] = S[store].filter(x => x.id !== id); dirty(); };

// ---- adding photos
// ---- example clothes, to try the app before photographing anything
const EXAMPLES = { skirt: 'midiskirt', pants: 'trousers', sweater: 'jumper', shirt: 'shirt', tshirt: 'tshirt', dress: 'dress', jacket: 'jacket', shoes: 'sneakers' };
const exLink = () => `<button class="b q" data-do="examples">Try with 80 example clothes</button>`;
async function examples() {
  shut(); if (S.items.some(i => i.sample) || busy) return; status('Getting the example clothes', 0);
  const list = Object.entries(EXAMPLES).flatMap(([k, type]) => Array.from({ length: 10 }, (_, n) => ({ url: `examples/${k}-${n}.jpg`, type }))); let n = 0;
  const files = await Promise.all(list.map(async e => { try { const r = await fetch(e.url); if (!r.ok) throw 0; const b = await r.blob(); status('Getting the example clothes', ++n / list.length); return Object.assign(new File([b], 'example.jpg', { type: 'image/jpeg' }), { example: e.type, src: e.url }); } catch { return null; } }));
  const ok = files.filter(Boolean); if (!ok.length) { status(''); return toast('The examples need an internet connection'); }
  adding = 'closet'; await addFiles(ok);
}
async function noExamples() {
  const it = S.items.filter(i => i.sample), ids = new Set(it.map(i => i.id)), hit = o => o.itemIds.some(x => ids.has(x)), out = S.outfits.filter(hit), nos = S.nos.filter(hit);
  for (const [s, l] of [['items', it], ['outfits', out], ['nos', nos]]) for (const x of l) await drop(s, x.id);
  S.lock.clear(); S.deck = null; shut(); render(); toast('Example clothes removed', async () => { for (const [s, l] of [['items', it], ['outfits', out], ['nos', nos]]) for (const x of l) await save(s, x); S.deck = null; render(); });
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
<button class="b" data-do="save-item">Save</button>${i.status === 'closet' ? `<button class="b q" data-do="around" data-id="${esc(i.id)}">Find outfits with this</button>` : ''}
${used.length ? `<div><h3>In ${used.length} saved outfit${used.length > 1 ? 's' : ''}</h3><div class="strip" style="margin-top:8px">${used.map(o => `<button class="pc" style="width:120px" data-do="outfit" data-id="${esc(o.id)}">${look(pieces(o))}</button>`).join('')}</div></div>` : ''}<button class="b r" data-do="del-item">Remove this piece</button>`); }
const pull = () => { if (!$('#e-name')) return; E.name = $('#e-name').value.trim(); E.note = $('#e-note').value.trim(); E.type = $('#e-type').value; E.pattern = $('#e-pattern').value; E.form = +$('#e-form').value; E.warm = +$('#e-warm').value; if ($('#e-cut')) E.useCut = $('#e-cut').checked; };
function outfit(id) { const o = S.outfits.find(x => x.id === id); if (!o) return; const p = pieces(o); S.open = id;
  sheet('Outfit', `<div style="max-width:380px;width:100%;margin:auto">${look(p)}</div><label>Name<input id="o-name" value="${esc(o.name)}" placeholder="Friday dinner"></label><label>Note<input id="o-note" value="${esc(o.note)}" placeholder="Tuck the shirt in"></label><p class="sm">${worn(o)}</p><div class="row eq"><button class="b q" data-do="edit-outfit">Change pieces</button><button class="b" data-do="wore">Wore it today</button></div><div class="strip">${p.map(i => card(i)).join('')}</div><button class="b r" data-do="del-outfit">Delete outfit</button>`);
  for (const k of ['name', 'note']) $('#o-' + k).onchange = async e => { await save('outfits', { ...S.outfits.find(x => x.id === id), [k]: e.target.value.trim() }); if (S.tab === 'outfits') render(true); }; }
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
  sheet('Settings and backup', `<div><h3>Backup</h3><p>Everything lives only on this phone. Save a backup file now and then, for example to iCloud Drive or Google Drive. Deleting the app deletes the closet.</p></div><div class="row eq"><button class="b" data-do="backup">Save a backup</button><button class="b q" data-do="restore">Restore one</button></div><div><h3>Example clothes</h3><p>${S.items.some(i => i.sample) ? 'Removing them also removes outfits made with them. Your own clothes stay.' : 'Load 80 pieces to try things out. You can remove them in one go.'}</p></div>${S.items.some(i => i.sample) ? '<button class="b q" data-do="no-examples">Remove example clothes</button>' : exLink()}<div><h3>Style model</h3><p>${ai.on ? `On. ${S.items.filter(i => i.emb).length} of ${S.items.length} pieces recognised.` : 'Off. Matching uses colours and the details you fill in.'}</p></div><button class="b q" data-do="${ai.on && S.items.every(i => i.emb) ? 'ai-off' : 'ai-on'}">${ai.on ? S.items.every(i => i.emb) ? 'Turn off' : 'Try again' : 'Turn on (about 115 MB)'}</button><p class="sm">${u} ${S.outfits.length} outfits saved, ${S.nos.length} ideas turned down.</p>`); }

// ---- backup
const b64 = b => b && new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const blob = u => { if (!u) return null; const [h, d] = u.split(','); return new Blob([Uint8Array.from(atob(d), c => c.charCodeAt(0))], { type: h.slice(5).split(';')[0] }); };
async function backup() { toast('Packing your closet'); const parts = ['{"app":"wardrobe","v":1,"items":['];
  for (const [n, i] of S.items.entries()) parts.push((n ? ',' : '') + JSON.stringify({ ...i, photo: await b64(i.photo), cut: await b64(i.cut), emb: i.emb && [...i.emb].map(v => +v.toFixed(5)) }));
  parts.push(`],"outfits":${JSON.stringify(S.outfits)},"nos":${JSON.stringify(S.nos)}}`); const d = new Date(), f = new File(parts, `wardrobe-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}.json`, { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
  if (/iP(hone|ad)/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) { sheet('Your backup is ready', '<button class="b" id="shr">Choose where to save it</button>'); $('#shr').onclick = () => navigator.share({ files: [f] }).then(shut).catch(e => e.name !== 'AbortError' && a.click()); }
  else { a.click(); toast('Backup saved'); } }
async function restore(f) { let j; try { j = JSON.parse(await f.text()); if (j.app !== 'wardrobe') throw 0; } catch { return toast('That is not a wardrobe backup'); }
  try { for (const i of j.items) await save('items', { ...i, photo: blob(i.photo), cut: blob(i.cut), emb: i.emb && Float32Array.from(i.emb) }); for (const s of ['outfits', 'nos']) for (const o of j[s]) await save(s, o); } catch { return; }
  S.deck = null; shut(); render(); toast(`Restored ${j.items.length} pieces and ${j.outfits.length} outfits`); }

const pickFiles = to => { adding = to; const f = $('#files'); f.multiple = to === 'closet'; f.value = ''; f.click(); };
const step = () => { S.at++; S.fresh = false; render(); };
const DO = {
  add: () => pickFiles('closet'), addmaybe: () => pickFiles('maybe'), close: shut, settings, examples, 'no-examples': noExamples, backup, restore: () => $('#restore').click(), item: id => { const i = item(id); i?.status === 'maybe' ? report(id) : edit(id); }, fix: edit, report, outfit,
  slot: k => { S.slot = k; render(); }, season: k => { S.season = k; S.deck = null; render(); }, occasion: k => { S.occasion = k; S.deck = null; render(); },
  'ai-on': () => { ai.clear(); ai.on = true; shut(); readAll(); }, 'ai-off': () => { ai.on = false; shut(); render(); },
  color: h => { pull(); E.colors = [{ hex: h, share: .8 }, ...E.colors.slice(1)]; const n = colorName(h); $('#e-cn').textContent = n; $('#e-name').placeholder = autoName(E); document.querySelectorAll('.sw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === h)); },
  'save-item': async () => { pull(); const cur = item(E.id); await save('items', { ...E, emb: E.emb || cur?.emb, check: false, edited: true }); S.deck = null; if (E.status === 'maybe') { render(true); return report(E.id); } shut(); render(true); toast('Saved'); },
  'del-item': async () => { const id = $('#e-name') ? E.id : S.open, old = item(id), outs = S.outfits; await drop('items', id); S.lock.delete(id); S.deck = null; shut(); render(true); toast(`${nameOf(old)} removed`, async () => { await save('items', old); S.deck = null; render(true); }); },
  around: id => { S.lock = new Set([id]); S.season = S.occasion = 'any'; S.deck = null; S.fresh = false; shut(); go('ideas'); },
  bought: async () => { await save('items', { ...item(S.open), status: 'closet' }); S.deck = null; shut(); render(); toast('Added to your closet'); },
  keep: id => { S.lock.has(id) ? S.lock.delete(id) : S.lock.add(id); S.fresh = true; if (!S.lock.size) S.fresh = false; render(true); },
  unkeep: () => { S.lock.clear(); S.deck = null; render(); }, mix: () => { S.deck = null; S.fresh = false; render(); }, next: step,
  yes: async () => { const o = S.deck[S.at], v = { id: uid(), itemIds: o.items.map(i => i.id), name: '', note: '', from: 'idea', worn: [], created: Date.now() }; await save('outfits', v); step(); toast('Saved to outfits', async () => { await drop('outfits', v.id); S.at = Math.max(0, S.at - 1); render(); }); },
  no: async () => { const o = S.deck[S.at], v = { id: uid(), itemIds: o.items.map(i => i.id), created: Date.now() }; await save('nos', v); step(); toast('You will see fewer like that', async () => { await drop('nos', v.id); S.at = Math.max(0, S.at - 1); render(); }); },
  build: () => build(), 'edit-outfit': () => build(S.outfits.find(o => o.id === S.open)), bslot: k => { B.slot = k; drawBuild(); },
  pick: id => { const s = slotOf(item(id)); if (B.ids.has(id)) B.ids.delete(id); else { if (!['layer', 'extra'].includes(s)) [...B.ids].forEach(x => item(x) && slotOf(item(x)) === s && B.ids.delete(x)); B.ids.add(id); } drawBuild(); },
  'save-build': async () => { const ids = [...B.ids].filter(item), old = S.outfits.find(o => o.id === B.id), twin = S.outfits.find(o => o.id !== B.id && sig(o.itemIds) === sig(ids)); if (twin) return toast('You already saved this outfit');
    const v = old ? { ...old, itemIds: ids } : { id: uid(), itemIds: ids, name: '', note: '', from: 'her', worn: [], created: Date.now() }; await save('outfits', v); S.deck = null; go('outfits'); outfit(v.id); toast('Outfit saved'); },
  wore: async () => { const o = S.outfits.find(x => x.id === S.open), w = o.worn || [], today = new Date().toDateString(); if (w.some(d => new Date(d).toDateString() === today)) return toast('Already marked for today'); await save('outfits', { ...o, worn: [...w, Date.now()] }); render(true); outfit(o.id); toast('Marked as worn today'); },
  'del-outfit': async () => { const o = S.outfits.find(x => x.id === S.open); await drop('outfits', o.id); S.deck = null; shut(); render(true); toast('Outfit deleted', async () => { await save('outfits', o); S.deck = null; render(true); }); },
};
document.addEventListener('click', e => { const n = e.target.closest('nav [data-tab]'); if (n) return go(n.dataset.tab); const b = e.target.closest('[data-do]'); if (b && !b.disabled) Promise.resolve(DO[b.dataset.do]?.(b.dataset.id)).catch(console.warn); });
document.addEventListener('change', e => { if (e.target.id === 'e-type') { const t = typeOf(e.target.value); $('#e-form').value = t.form; $('#e-warm').value = t.warm; pull(); $('#e-name').placeholder = autoName(E); } });
document.addEventListener('input', e => { if (e.target.id !== 'q') return; S.q = e.target.value; const t = document.createElement('div'); t.innerHTML = VIEW.closet(); $('#list').replaceWith(t.querySelector('#list')); });
document.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { adding = S.tab === 'shop' ? 'maybe' : 'closet'; shut(); addFiles(f); } });
$('#files').onchange = e => addFiles(e.target.files); $('#restore').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); };
$('#sheet').addEventListener('click', e => e.target.id === 'sheet' && shut());
try { [S.items, S.outfits, S.nos] = await Promise.all(['items', 'outfits', 'nos'].map(all)); render(); if (ai.crashed && ai.on) { ai.on = false; offer(); } else if (S.items.some(i => !i.emb)) ai.asked ? readAll() : offer(); }
catch (e) { console.error(e); $('#view').innerHTML = '<p>The closet could not be opened. Private browsing can block storage, so open this page in a normal window.</p>'; }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
