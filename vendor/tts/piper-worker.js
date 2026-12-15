/* Offline voice: turns text into speech audio on the phone, in a background worker.
   Pieces: piper_phonemize (eSpeak-NG, English only) turns words into phonemes, and
   ONNX Runtime runs a Piper voice model on them. The page builds this worker from
   ort.wasm-core.min.js + piper_phonemize.js + this file, read from the phone's offline
   copy, and hands over every binary in the init message, so nothing here touches the
   network. Messages:
     {type:"init", cfg, model, phonWasm, phonData, ortWasm}  -> {type:"ready", sampleRate}
     {type:"say", id, text}                                  -> {type:"audio", id, pcm, sampleRate}
   Errors come back as {type:"error", id, message}. */
var cfg = null, session = null, phonWasm = null, phonData = null, ready = null;

function init(m) {
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.simd = true;
  ort.env.wasm.wasmPaths = { "ort-wasm-simd.wasm": m.ortWasm, "ort-wasm.wasm": m.ortWasm };
  cfg = m.cfg; phonData = m.phonData;
  return WebAssembly.compile(m.phonWasm).then(function (mod) {
    phonWasm = mod;
    return ort.InferenceSession.create(new Uint8Array(m.model), { executionProviders: ["wasm"] });
  }).then(function (s) { session = s; return cfg.audio.sample_rate; });
}

// The phonemizer runs as a small program: one fresh instance per call (it exits when
// done), built from the already-compiled module and data so each call is quick.
function phonemize(text) {
  return new Promise(function (resolve, reject) {
    var out = null;
    createPiperPhonemize({
      print: function (line) { try { out = JSON.parse(line).phoneme_ids; } catch (e) {} },
      printErr: function () {},
      noInitialRun: true,
      instantiateWasm: function (imports, done) {
        WebAssembly.instantiate(phonWasm, imports).then(function (inst) { done(inst); }, reject);
        return {};
      },
      getPreloadedPackage: function () { return phonData.slice(0); },
    }).then(function (m) {
      try {
        m.callMain(["-l", cfg.espeak.voice, "--input", JSON.stringify([{ text: text }]), "--espeak_data", "/espeak-ng-data"]);
      } catch (e) { /* exit() throws after main returns */ }
      if (out && out.length) resolve(out); else reject(new Error("No phonemes for: " + text.slice(0, 40)));
    }, reject);
  });
}

function say(text) {
  return phonemize(text).then(function (ids) {
    var inf = cfg.inference || {};
    var feeds = {
      input: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
      input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
      scales: new ort.Tensor("float32", Float32Array.from([inf.noise_scale || 0.667, inf.length_scale || 1, inf.noise_w || 0.8]), [3])
    };
    if (cfg.num_speakers > 1) feeds.sid = new ort.Tensor("int64", BigInt64Array.from([0n]), [1]);
    return session.run(feeds);
  }).then(function (res) {
    var out = res.output || res[Object.keys(res)[0]];
    return out.data;
  });
}

// One job at a time keeps memory low on the phone.
var chain = Promise.resolve();
self.onmessage = function (e) {
  var m = e.data;
  if (m.type === "init") {
    ready = init(m);
    ready.then(function (sr) { self.postMessage({ type: "ready", sampleRate: sr }); },
      function (err) { self.postMessage({ type: "error", id: null, message: String(err && err.message || err) }); });
    return;
  }
  if (m.type === "say") {
    chain = chain.then(function () { return ready; }).then(function () { return say(m.text); }).then(function (pcm) {
      var copy = new Float32Array(pcm);
      self.postMessage({ type: "audio", id: m.id, pcm: copy, sampleRate: cfg.audio.sample_rate }, [copy.buffer]);
    }, function (err) {
      self.postMessage({ type: "error", id: m.id, message: String(err && err.message || err) });
    });
  }
};
