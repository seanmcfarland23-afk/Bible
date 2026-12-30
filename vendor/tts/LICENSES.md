# Offline voice: components and licenses

| File | What it is | License | Source |
|---|---|---|---|
| `ort.wasm-core.min.js`, `ort-wasm-simd.wasm` | ONNX Runtime Web 1.18.0 (runs the voice model) | MIT | https://github.com/microsoft/onnxruntime, npm `onnxruntime-web@1.18.0` |
| `piper_phonemize.js`, `piper_phonemize.wasm`, `piper_phonemize.data` | piper-phonemize with eSpeak NG, compiled to WebAssembly (turns text into phonemes) | GPL-3.0 (eSpeak NG), MIT (piper-phonemize) | https://github.com/rhasspy/piper-phonemize, https://github.com/espeak-ng/espeak-ng; WebAssembly build from npm `@diffusionstudio/piper-wasm@1.0.0` |
| `piper-worker.js` | Glue code used by app versions before 1.6 (the current worker lives in `js/voice.js`) | Same as this repository | This repository |
| `../../data/tts/en_US-kristin-medium.*`, `../../data/tts/en_US-norman-medium.*` | Piper voice models | Public domain (trained on LibriVox recordings); see `MODEL_CARD-*.md` | https://github.com/rhasspy/piper, via the sherpa-onnx `tts-models` release |

`piper_phonemize.data` has been reduced to the English parts of the eSpeak NG data (all other language dictionaries removed); the files kept are unchanged. The full eSpeak NG source, including the data, is available at https://github.com/espeak-ng/espeak-ng under the GNU General Public License version 3.

Text preparation for the voice (`js/voice-text.js`) and the pronunciation list of Bible names (`js/voice-lexicon.js`, written in eSpeak NG phoneme notation) were written for this app and are under the same terms as this repository.
