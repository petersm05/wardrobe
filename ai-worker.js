// Runs the fashion vision model on the phone itself, off the main thread.
import { env, AutoProcessor, CLIPVisionModelWithProjection, RawImage } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
env.allowLocalModels = false;
const ID = 'Marqo/marqo-fashionCLIP', revision = '44f4c655124ed71e90cbf528d82f508d69d8a81b';
let ready;
const load = () => ready ||= (async () => {
  const files = {}, progress_callback = p => { if (p.status !== 'progress' || !p.total) return; files[p.file] = [p.loaded, p.total];
    const v = Object.values(files); postMessage({ progress: v.reduce((s, f) => s + f[0], 0), total: v.reduce((s, f) => s + f[1], 0) }); };
  return Promise.all([AutoProcessor.from_pretrained(ID, { revision, progress_callback }), CLIPVisionModelWithProjection.from_pretrained(ID, { revision, dtype: 'q8', device: 'wasm', progress_callback })]);
})().catch(e => { ready = null; throw e; });
let queue = Promise.resolve();
onmessage = ({ data: { id, blob } }) => { queue = queue.then(async () => {
  try { const [proc, model] = await load(); if (!blob) return postMessage({ id, ok: true });
    const { image_embeds } = await model(await proc(await RawImage.fromBlob(blob))); const emb = Float32Array.from(image_embeds.data); let n = Math.hypot(...emb); emb.forEach((v, i) => emb[i] = v / n);
    postMessage({ id, emb });
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); } }); };
