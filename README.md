# My wardrobe
Keep your clothes and outfits, discover new combinations and check possible buys. Open it at https://petersm05.github.io/wardrobe/

A static web app, hosted on GitHub Pages. There is no server code and no build step.

- iPhone: open the link in Safari, Share, Add to Home Screen. Android: open in Chrome, menu, Add to Home screen.
- Photos, outfits and the backup stay on the phone (IndexedDB). The host only ever serves the app's own files.
- On first use the phone downloads the Marqo FashionCLIP vision model (Apache-2.0) from Hugging Face and the Transformers.js runtime from jsDelivr.

- Splitting an outfit photo into pieces uses a second model, [YOLOS Fashionpedia](https://huggingface.co/valentinafevu/yolos-fashionpedia) (MIT), downloaded only when she asks for it. `split.js` cleans up its boxes.

`engine.js` matching rules and learning. `photo.js` cut-out and colours. `ai-worker.js` the model. `labels.js` what it can recognise: after changing that file run `python3 tools/serve.py 4178` and open `/make-labels` to rebuild `labels.json`. After changing app files, raise the version in `sw.js`.

Example photos in `examples/` come from [clothing-dataset](https://github.com/alexeygrigorev/clothing-dataset), public domain (CC0 1.0).
