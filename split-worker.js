// Finds the separate pieces in one outfit photo, on the phone itself. Runs once per photo and is then closed, to give the memory back.
import { env, AutoModelForObjectDetection, Tensor } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
env.allowLocalModels = false;
const ID = 'onnx-community/yolos-fashionpedia-ONNX', revision = '3a222b407d2d133b20bcab308559223dfb2d706b', EDGE = 640;
onmessage = async ({ data: blob }) => { try {
  const files = {}, progress_callback = p => { if (p.status !== 'progress' || !p.total) return; files[p.file] = [p.loaded, p.total]; const v = Object.values(files); postMessage({ progress: v.reduce((s, f) => s + f[0], 0), total: v.reduce((s, f) => s + f[1], 0) }); };
  const model = await AutoModelForObjectDetection.from_pretrained(ID, { revision, dtype: 'q8', device: 'wasm', progress_callback }); postMessage({ ready: true });
  const bmp = await createImageBitmap(blob), k = EDGE / Math.max(bmp.width, bmp.height), w = Math.max(32, Math.round(bmp.width * k / 16) * 16), h = Math.max(32, Math.round(bmp.height * k / 16) * 16);
  const x = new OffscreenCanvas(w, h).getContext('2d'); x.drawImage(bmp, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, f = new Float32Array(3 * w * h), mean = [.485, .456, .406], sd = [.229, .224, .225];
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) f[c * w * h + i] = (d[i * 4 + c] / 255 - mean[c]) / sd[c];
  const { logits, pred_boxes } = await model({ pixel_values: new Tensor('float32', f, [1, 3, h, w]) }), [, n, cl] = logits.dims, l = logits.data, b = pred_boxes.data, raw = [];
  for (let i = 0; i < n; i++) { const r = l.subarray(i * cl, i * cl + cl), m = Math.max(...r); let sum = 0, best = 0; for (let j = 0; j < cl; j++) { sum += Math.exp(r[j] - m); if (j < cl - 1 && r[j] > r[best]) best = j; }
    const p = Math.exp(r[best] - m) / sum; if (p > .2) { const [cx, cy, bw, bh] = b.subarray(i * 4, i * 4 + 4); raw.push({ k: best, p, b: [cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2] }); } }
  postMessage({ raw });
} catch (e) { postMessage({ error: String(e?.message || e) }); } };
