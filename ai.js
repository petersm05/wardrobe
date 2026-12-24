// Talks to the model worker and turns its fingerprint of a photo into type and pattern.
import { TYPES, PATTERNS } from './labels.js';
const F = 'loading-model'; let w, seq = 0, idle, wait = new Map(), table; const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } };
export const ai = { get on() { return ls('ai') === 'on'; }, set on(v) { ls('ai', v ? 'on' : 'off'); }, get asked() { return !!ls('ai'); }, get crashed() { return !!ls(F); }, clear() { ls(F, null); }, onprogress: null };
const vec = b => new Float32Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer);
const labels = async () => table ||= fetch('labels.json').then(r => r.json()).then(j => ({ types: Object.entries(j.types).map(([k, v]) => [k, vec(v)]), patterns: Object.entries(j.patterns).map(([k, v]) => [k, vec(v)]), worn: Object.entries(j.worn).map(([k, v]) => [k, vec(v)]) })).catch(e => { table = null; throw e; });
export function ask(blob) {
  clearTimeout(idle);
  if (!w) { ls(F, '1'); w = new Worker('ai-worker.js', { type: 'module' });
    w.onmessage = ({ data: d }) => { if (d.progress !== undefined) return ai.onprogress?.(d.progress, d.total); ls(F, null); const p = wait.get(d.id); wait.delete(d.id); if (d.error) p?.no(new Error(d.error)); else p?.ok(d.emb);
      if (!wait.size) idle = setTimeout(stop, 45000); }; // give the memory back when idle
    w.onerror = e => { e.preventDefault?.(); ls(F, null); wait.forEach(p => p.no(new Error('The style model could not start'))); wait.clear(); stop(); }; }
  return new Promise((ok, no) => { wait.set(++seq, { ok, no }); w.postMessage({ id: seq, blob }); });
}
export const rest = () => { if (w && !wait.size) stop(); }; // free the memory for another model
const stop = () => { w?.terminate(); w = null; };
addEventListener('pagehide', () => ls(F, null));
const top = (emb, list) => { const s = list.map(([k, v]) => { let d = 0; for (let i = 0; i < v.length; i++) d += v[i] * emb[i]; return [k, d]; }), m = Math.max(...s.map(x => x[1])), e = s.map(([k, d]) => [k, Math.exp((d - m) * 100)]), t = e.reduce((a, x) => a + x[1], 0); return e.map(([k, v]) => [k, v / t]).sort((a, b) => b[1] - a[1]); };
export async function tags(emb, slots) { const l = await labels(), ty = top(emb, slots ? l.types.filter(([k]) => slots.includes(TYPES.find(y => y.id === k).slot)) : l.types), pa = top(emb, l.patterns), t = TYPES.find(x => x.id === ty[0][0]);
  return { type: t.id, form: t.form, warm: t.warm, pattern: pa[0][1] > (['shoes', 'bag'].includes(t.slot) ? .85 : .6) ? pa[0][0] : 'plain', worn: top(emb, l.worn)[0][0] === 'worn', sure: ty.filter(x => TYPES.find(y => y.id === x[0]).slot === t.slot).reduce((s, x) => s + x[1], 0), ranked: ty.slice(0, 3) }; }
