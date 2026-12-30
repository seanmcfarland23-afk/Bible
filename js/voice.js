/* Offline voice for the app. Runs a public-domain Piper voice on the phone (the worker
   below) and plays the result as ordinary audio, which, unlike the phone's built-in voice,
   keeps playing with the silent switch on.
   window.OfflineVoice:
     VOICES                      the voices on offer
     installed()                 id of the downloaded voice, or ""
     download(id, onProgress)    fetch and keep everything offline (Promise)
     remove()                    delete the downloaded voice (Promise)
     unlock()                    call inside a tap so later playback is allowed
     play(text, rate, onEnd, onErr), prefetch(text), pause(), resume(), stop(), setRate(r)
   Text goes through js/voice-text.js first (references, abbreviations, Bible names), and
   a text ending in "\n" marks the end of a verse or paragraph (a slightly longer pause). */
(function () {
  var CACHE = "voice-v1";
  // piper-worker.js is no longer used (the worker is built from workerMain below), but
  // phones that downloaded the voice earlier still have it in their offline copy.
  var ENGINE = ["vendor/tts/ort.wasm-core.min.js", "vendor/tts/ort-wasm-simd.wasm",
    "vendor/tts/piper_phonemize.js", "vendor/tts/piper_phonemize.wasm", "vendor/tts/piper_phonemize.data"];
  // pace: the model's length scale at 1× (above 1 is slower). Both LibriVox readers speak
  // briskly (Norman about 220 words a minute, Kristin 195); these bring them to about 195
  // and 180, an unhurried reading pace, before the pauses between sentences.
  var VOICES = [
    { id: "kristin", name: "Kristin", desc: "US English, female", file: "data/tts/en_US-kristin-medium", mb: 75, pace: 1.1 },
    { id: "norman", name: "Norman", desc: "US English, male", file: "data/tts/en_US-norman-medium", mb: 75, pace: 1.22 }
  ];
  var KEY = "bibleapp.voice";
  function installed() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function voiceById(id) { return VOICES.filter(function (v) { return v.id === id; })[0]; }
  function filesFor(id) { var v = voiceById(id); return ENGINE.concat([v.file + ".onnx", v.file + ".onnx.json"]); }

  function download(id, onProgress) {
    var files = filesFor(id), done = 0, total = 0;
    return caches.open(CACHE).then(function (c) {
      // Fetch one file at a time so the progress bar moves smoothly on slow links.
      return files.reduce(function (p, url) {
        return p.then(function () {
          return fetch(url, { cache: "no-store" }).then(function (r) {
            if (!r.ok) throw new Error("Download failed: " + url);
            var len = Number(r.headers.get("content-length")) || 0; total += len;
            if (!r.body || !r.body.getReader) return r.blob().then(function (b) { done += b.size; onProgress && onProgress(done, total, files.length); return c.put(url, new Response(b, { headers: { "content-type": r.headers.get("content-type") || "application/octet-stream" } })); });
            var rd = r.body.getReader(), parts = [];
            function pump() {
              return rd.read().then(function (x) {
                if (x.done) return c.put(url, new Response(new Blob(parts), { headers: { "content-type": r.headers.get("content-type") || "application/octet-stream" } }));
                parts.push(x.value); done += x.value.length; onProgress && onProgress(done, Math.max(total, done), files.length); return pump();
              });
            }
            return pump();
          });
        });
      }, Promise.resolve());
    }).then(function () {
      try { localStorage.setItem(KEY, id); } catch (e) {}
      resetWorker();
    });
  }
  function remove() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    resetWorker();
    return caches.delete(CACHE);
  }

  // ----- Worker -----
  /* Runs inside the worker, built from ort.wasm-core.min.js + piper_phonemize.js + this
     function's source; every binary comes in the init message, so nothing here touches
     the network. Messages:
       {type:"init", cfg, model, phonWasm, phonData, ortWasm}  -> {type:"ready", sampleRate}
       {type:"say", id, text, plain, ipa, pause, scales}       -> {type:"audio", id, pcm, sampleRate}
     text has a stand-in word ("Zob") for each name in ipa; its phonemes are replaced by
     those. plain is the same text with the names, used if the stand-ins can't be found.
     Each sentence is synthesized on its own (as Piper itself does), its edges trimmed, and
     joined with a natural pause; pause seconds of silence follow the last one. */
  function workerMain() {
    var cfg = null, session = null, phonWasm = null, phonData = null, ready = null, map = null, Z = null;
    function init(m) {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.simd = true;
      ort.env.wasm.wasmPaths = { "ort-wasm-simd.wasm": m.ortWasm, "ort-wasm.wasm": m.ortWasm };
      cfg = m.cfg; phonData = m.phonData; map = cfg.phoneme_id_map;
      Z = { z: map.z[0], o: map["ɒ"][0], b: map.b[0], s1: map["ˈ"][0], s2: map["ˌ"][0] };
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
          print: function (line) { try { var r = JSON.parse(line); out = (out || []).concat(r.phoneme_ids); } catch (e) {} },
          printErr: function () {},
          noInitialRun: true,
          instantiateWasm: function (imports, done) {
            WebAssembly.instantiate(phonWasm, imports).then(function (inst) { done(inst); }, reject);
            return {};
          },
          getPreloadedPackage: function () { return phonData.slice(0); }
        }).then(function (m) {
          try {
            m.callMain(["-l", cfg.espeak.voice, "--input", JSON.stringify([{ text: text }]), "--espeak_data", "/espeak-ng-data"]);
          } catch (e) { /* exit() throws after main returns */ }
          if (out && out.length) resolve(out); else reject(new Error("No phonemes for: " + text.slice(0, 40)));
        }, reject);
      });
    }
    function idsOf(ipa) {
      var out = [];
      Array.from(ipa).forEach(function (c) { if (map[c]) out.push(map[c][0], 0); });
      return out;
    }
    // Swap the stand-in's phonemes (z ˈ ɒ b, each followed by a pad) for the name's.
    function substitute(ids, ipa) {
      if (!ipa || !ipa.length) return ids;
      var out = [], k = 0;
      for (var i = 0; i < ids.length; i++) {
        if (k < ipa.length && ids[i] === Z.z && ids[i + 1] === 0) {
          var j = i + 2;
          if ((ids[j] === Z.s1 || ids[j] === Z.s2) && ids[j + 1] === 0) j += 2;
          if (ids[j] === Z.o && ids[j + 1] === 0 && ids[j + 2] === Z.b && ids[j + 3] === 0) {
            Array.prototype.push.apply(out, idsOf(ipa[k++])); i = j + 3; continue;
          }
        }
        out.push(ids[i]);
      }
      return k === ipa.length ? out : null;
    }
    // Sentences: piper_phonemize marks each with BOS (1) ... EOS (2).
    function sentences(ids) {
      var out = [], cur = [];
      ids.forEach(function (x) { cur.push(x); if (x === 2) { out.push(cur); cur = []; } });
      if (cur.length > 2) { if (cur[cur.length - 1] !== 2) cur.push(2); out.push(cur); }
      return out;
    }
    function run(ids, scales) {
      var feeds = {
        input: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
        input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
        scales: new ort.Tensor("float32", Float32Array.from(scales), [3])
      };
      if (cfg.num_speakers > 1) feeds.sid = new ort.Tensor("int64", BigInt64Array.from([0n]), [1]);
      return session.run(feeds).then(function (res) { var o = res.output || res[Object.keys(res)[0]]; return o.data; });
    }
    // Trim the model's own leading/trailing silence so pauses are ours and even.
    function trim(a, sr) {
      var win = Math.round(sr * 0.01), n = Math.floor(a.length / win), first = -1, last = -1, i, j, e;
      for (i = 0; i < n; i++) {
        for (e = 0, j = i * win; j < (i + 1) * win; j++) e += a[j] * a[j];
        if (Math.sqrt(e / win) > 0.0012) { if (first < 0) first = i; last = i; }
      }
      if (first < 0) return a;
      var s = Math.max(0, first * win - Math.round(0.02 * sr)), end = Math.min(a.length, (last + 1) * win + Math.round(0.03 * sr));
      var b = a.slice(s, end), f = Math.min(b.length, Math.round(0.008 * sr));
      for (i = 0; i < f; i++) b[b.length - 1 - i] *= i / f;
      return b;
    }
    function say(m) {
      var inf = cfg.inference || {}, sr = cfg.audio.sample_rate;
      var scales = m.scales || [inf.noise_scale || 0.667, inf.length_scale || 1, inf.noise_w || 0.8];
      return phonemize(m.text).then(function (ids) {
        var sub = substitute(ids, m.ipa);
        return sub || (m.plain && m.plain !== m.text ? phonemize(m.plain) : ids);
      }).then(function (ids) {
        var parts = sentences(ids), pcm = [];
        return parts.reduce(function (p, s, i) {
          return p.then(function () { return run(s, scales); }).then(function (a) {
            pcm.push(trim(a, sr));
            pcm.push(new Float32Array(Math.round(sr * (i < parts.length - 1 ? 0.32 : m.pause || 0))));
          });
        }, Promise.resolve()).then(function () {
          var n = 0, o = 0; pcm.forEach(function (x) { n += x.length; });
          var all = new Float32Array(n); pcm.forEach(function (x) { all.set(x, o); o += x.length; });
          return all;
        });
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
        chain = chain.then(function () { return ready; }).then(function () { return say(m); }).then(function (pcm) {
          self.postMessage({ type: "audio", id: m.id, pcm: pcm, sampleRate: cfg.audio.sample_rate }, [pcm.buffer]);
        }, function (err) {
          self.postMessage({ type: "error", id: m.id, message: String(err && err.message || err) });
        });
      }
    };
  }

  var worker = null, ready = null, sampleRate = 22050, jobs = {}, nextId = 1;
  function resetWorker() { if (worker) worker.terminate(); worker = null; ready = null; jobs = {}; cache = {}; order = []; }
  // Read a file from the phone's offline copy, falling back to the network.
  function file(url, kind) {
    return caches.open(CACHE).then(function (c) { return c.match(url); }).then(function (r) { return r || fetch(url); }).then(function (r) {
      if (!r.ok) throw new Error("Missing " + url);
      return kind === "text" ? r.text() : kind === "json" ? r.json() : r.arrayBuffer();
    });
  }
  function ensure() {
    if (ready) return ready;
    var v = voiceById(installed());
    if (!v) return Promise.reject(new Error("No offline voice downloaded"));
    ready = Promise.all([file("vendor/tts/ort.wasm-core.min.js", "text"), file("vendor/tts/piper_phonemize.js", "text"),
      file(v.file + ".onnx.json", "json"), file(v.file + ".onnx"), file("vendor/tts/piper_phonemize.wasm"), file("vendor/tts/piper_phonemize.data"), file("vendor/tts/ort-wasm-simd.wasm")
    ]).then(function (f) {
      var src = URL.createObjectURL(new Blob([f[0], "\n;\n", f[1], "\n;\n(", workerMain.toString(), ")();\n"], { type: "text/javascript" }));
      var ortWasm = URL.createObjectURL(new Blob([f[6]], { type: "application/wasm" }));
      worker = new Worker(src);
      return new Promise(function (res, rej) {
        worker.onmessage = function (e) {
          var m = e.data;
          if (m.type === "ready") { sampleRate = m.sampleRate; res(); return; }
          if (m.type === "error" && m.id == null) { rej(new Error(m.message)); return; }
          var j = jobs[m.id]; if (!j) return; delete jobs[m.id];
          if (m.type === "audio") j.res(wavURL(m.pcm, m.sampleRate)); else j.rej(new Error(m.message));
        };
        worker.onerror = function (e) { rej(new Error(e.message || "Voice failed to start")); };
        worker.postMessage({ type: "init", cfg: f[2], model: f[3], phonWasm: f[4], phonData: f[5], ortWasm: ortWasm }, [f[3], f[4]]);
      });
    });
    ready.catch(function () { ready = null; if (worker) { worker.terminate(); worker = null; } });
    return ready;
  }
  function wavURL(pcm, sr) {
    var n = pcm.length, b = new ArrayBuffer(44 + n * 2), d = new DataView(b);
    function w(o, s) { for (var i = 0; i < s.length; i++) d.setUint8(o + i, s.charCodeAt(i)); }
    w(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, sr, true); d.setUint32(28, sr * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); w(36, "data"); d.setUint32(40, n * 2, true);
    for (var i = 0, o = 44; i < n; i++, o += 2) { var s = Math.max(-1, Math.min(1, pcm[i])); d.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
    return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
  }

  // The speed menu is met mostly by reading faster or slower (which sounds natural), and
  // only the rest by speeding up playback.
  function synthRate(rate) { return Math.max(0.8, Math.min(1.3, rate || 1)); }
  var curRate = 1;
  // Recent results are kept so prefetching, pausing and going back don't redo work.
  var cache = {}, order = [];
  function job(raw, rate) {
    var VT = window.VoiceText, v = voiceById(installed()) || {}, sr = synthRate(rate);
    var p = VT ? VT.prepare(raw) : { text: String(raw).trim(), ipa: [] };
    // Slightly less random variation than Piper's defaults (0.667, 0.8): steadier rhythm
    // and fewer odd syllables, which suits reading aloud.
    var inf = { noise_scale: 0.6, noise_w: 0.6 };
    return { type: "say", text: p.text, ipa: p.ipa, plain: VT ? VT.normalize(raw) : p.text, pause: VT ? VT.pauseAfter(raw) : 0.25,
      scales: [inf.noise_scale, (v.pace || 1) / sr, inf.noise_w], rate: sr };
  }
  // A clip made at another speed is still used (playback makes up the difference), so
  // changing the speed mid-reading never waits for clips to be made again.
  function synth(raw, rate) {
    var sr = synthRate(rate), key = raw;
    if (cache[key]) return cache[key];
    var p = ensure().then(function () {
      var m = job(raw, rate);
      if (!m.text) return { url: SILENCE, rate: sr };
      return new Promise(function (res, rej) { var id = nextId++; m.id = id; jobs[id] = { res: function (u) { res({ url: u, rate: sr }); }, rej: rej }; worker.postMessage(m); });
    });
    cache[key] = p; order.push(key);
    while (order.length > 12) { var old = order.shift(); var op = cache[old]; delete cache[old]; if (op) op.then(function (c) { if (c.url !== SILENCE) setTimeout(function () { URL.revokeObjectURL(c.url); }, 60000); }, function () {}); }
    p.catch(function () { delete cache[key]; });
    return p;
  }

  // ----- Playback -----
  // One audio element for everything: once it has played inside a tap, iPhone lets it
  // play again later without a tap, which speech needs because audio arrives a moment later.
  var el = null, token = 0, clipRate = 1;
  function audio() {
    if (!el) { el = new Audio(); el.setAttribute("playsinline", ""); el.preload = "auto"; }
    return el;
  }
  var SILENCE = (function () { var b = new Uint8Array(44 + 800), d = new DataView(b.buffer), w = function (o, s) { for (var i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
    w(0, "RIFF"); d.setUint32(4, 36 + 800, true); w(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, "data"); d.setUint32(40, 800, true);
    for (var i = 44; i < b.length; i++) b[i] = 128; return URL.createObjectURL(new Blob([b], { type: "audio/wav" })); })();
  function unlock() {
    var a = audio();
    try { a.src = SILENCE; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    if (installed()) ensure().catch(function () {});
  }
  function applyRate(a) { var r = curRate / clipRate; a.playbackRate = r; a.defaultPlaybackRate = r; if ("preservesPitch" in a) a.preservesPitch = true; }
  function play(text, rate, onEnd, onErr) {
    var my = ++token, a = audio();
    curRate = rate || 1;
    synth(text, curRate).then(function (c) {
      if (my !== token) return;
      a.onended = function () { if (my === token) onEnd(); };
      a.onerror = function () { if (my === token) onErr(new Error("Playback failed")); };
      a.src = c.url; clipRate = c.rate; applyRate(a);
      var p = a.play(); if (p && p.catch) p.catch(function (e) { if (my === token) onErr(e); });
    }, function (e) { if (my === token) onErr(e); });
  }
  function prefetch(text) { if (text && installed()) synth(text, curRate).catch(function () {}); }
  function pause() { if (el) el.pause(); }
  function resume() { if (el && el.src) { var p = el.play(); if (p && p.catch) p.catch(function () {}); } }
  function stop() { token++; if (el) { el.pause(); el.onended = null; } }
  function setRate(r) { curRate = r || 1; if (el) applyRate(el); }

  window.OfflineVoice = { VOICES: VOICES, installed: installed, download: download, remove: remove, unlock: unlock,
    play: play, prefetch: prefetch, pause: pause, resume: resume, stop: stop, setRate: setRate, warm: function () { return ensure(); } };
})();
