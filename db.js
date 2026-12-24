// Everything lives in this phone's IndexedDB.
const open = new Promise((ok, no) => { const r = indexedDB.open('wardrobe', 2);
  r.onupgradeneeded = () => ['items', 'outfits', 'nos', 'likes'].forEach(s => r.result.objectStoreNames.contains(s) || r.result.createObjectStore(s, { keyPath: 'id' })); r.onblocked = () => no(new Error('blocked')); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error); });
const tx = async (s, mode, fn) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction(s, mode), q = fn(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const all = s => tx(s, 'readonly', o => o.getAll());
export const put = (s, v) => tx(s, 'readwrite', o => o.put(v));
export const del = (s, id) => tx(s, 'readwrite', o => o.delete(id));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
