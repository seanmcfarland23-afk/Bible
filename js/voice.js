/* Offline voice for the app. Runs a public-domain Piper voice on the phone (see
   vendor/tts/piper-worker.js) and plays the result as ordinary audio, which, unlike the
   phone's built-in voice, keeps playing with the silent switch on.
   window.OfflineVoice:
     VOICES                      the voices on offer
     installed()                 id of the downloaded voice, or ""
     download(id, onProgress)    fetch and keep everything offline (Promise)
     remove()                    delete the downloaded voice (Promise)
     unlock()                    call inside a tap so later playback is allowed
     play(text, rate, onEnd, onErr), prefetch(text), pause(), resume(), stop() */
(function () {
  var CACHE = "voice-v1";
  var ENGINE = ["vendor/tts/piper-worker.js", "vendor/tts/ort.wasm-core.min.js", "vendor/tts/ort-wasm-simd.wasm",
    "vendor/tts/piper_phonemize.js", "vendor/tts/piper_phonemize.wasm", "vendor/tts/piper_phonemize.data"];
  var VOICES = [
    { id: "kristin", name: "Kristin", desc: "US English, female", file: "data/tts/en_US-kristin-medium", mb: 75 },
    { id: "norman", name: "Norman", desc: "US English, male", file: "data/tts/en_US-norman-medium", mb: 75 }
  ];
  var KEY = "bibleapp.voice";
  function installed() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function voiceById(id) { return VOICES.filter(function (v) { return v.id === id; })[0]; }
  function filesFor(id) { var v = voiceById(id); return ENGINE.concat([v.file + ".onnx", v.file + ".onnx.json"]); }

  function download(id, onProgress) {
    var files = filesFor(id), done = 0, total = 0, sizes = {};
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
  var worker = null, ready = null, sampleRate = 22050, jobs = {}, nextId = 1;
  function resetWorker() { if (worker) worker.terminate(); worker = null; ready = null; jobs = {}; cache = {}; }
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
    ready = Promise.all([file("vendor/tts/ort.wasm-core.min.js", "text"), file("vendor/tts/piper_phonemize.js", "text"), file("vendor/tts/piper-worker.js", "text"),
      file(v.file + ".onnx.json", "json"), file(v.file + ".onnx"), file("vendor/tts/piper_phonemize.wasm"), file("vendor/tts/piper_phonemize.data"), file("vendor/tts/ort-wasm-simd.wasm")
    ]).then(function (f) {
      var src = URL.createObjectURL(new Blob([f[0], "\n;\n", f[1], "\n;\n", f[2]], { type: "text/javascript" }));
      var ortWasm = URL.createObjectURL(new Blob([f[7]], { type: "application/wasm" }));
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
        worker.postMessage({ type: "init", cfg: f[3], model: f[4], phonWasm: f[5], phonData: f[6], ortWasm: ortWasm }, [f[4], f[5]]);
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
  // Recent results are kept so prefetching, pausing and going back don't redo work.
  var cache = {}, order = [];
  function synth(text) {
    if (cache[text]) return cache[text];
    var p = ensure().then(function () {
      return new Promise(function (res, rej) { var id = nextId++; jobs[id] = { res: res, rej: rej }; worker.postMessage({ type: "say", id: id, text: text }); });
    });
    cache[text] = p; order.push(text);
    while (order.length > 12) { var old = order.shift(); var op = cache[old]; delete cache[old]; if (op) op.then(function (u) { setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }, function () {}); }
    p.catch(function () { delete cache[text]; });
    return p;
  }

  // ----- Playback -----
  // One audio element for everything: once it has played inside a tap, iPhone lets it
  // play again later without a tap, which speech needs because audio arrives a moment later.
  var el = null, token = 0;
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
  function play(text, rate, onEnd, onErr) {
    var my = ++token, a = audio();
    synth(text).then(function (url) {
      if (my !== token) return;
      a.onended = function () { if (my === token) onEnd(); };
      a.onerror = function () { if (my === token) onErr(new Error("Playback failed")); };
      a.src = url; a.playbackRate = rate || 1; a.defaultPlaybackRate = rate || 1;
      if ("preservesPitch" in a) a.preservesPitch = true;
      var p = a.play(); if (p && p.catch) p.catch(function (e) { if (my === token) onErr(e); });
    }, function (e) { if (my === token) onErr(e); });
  }
  function prefetch(text) { if (text && installed()) synth(text).catch(function () {}); }
  function pause() { if (el) el.pause(); }
  function resume() { if (el && el.src) { var p = el.play(); if (p && p.catch) p.catch(function () {}); } }
  function stop() { token++; if (el) { el.pause(); el.onended = null; } }
  function setRate(r) { if (el) { el.playbackRate = r; el.defaultPlaybackRate = r; } }

  window.OfflineVoice = { VOICES: VOICES, installed: installed, download: download, remove: remove, unlock: unlock,
    play: play, prefetch: prefetch, pause: pause, resume: resume, stop: stop, setRate: setRate, warm: function () { return ensure(); } };
})();
