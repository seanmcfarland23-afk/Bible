/* Offline support. Shell: cache-first with background refresh. Bible text: cache-first.
   Commentary: handled by the page (network first, kept for offline). */
var SHELL="shell-v18";
var FILES=["./","index.html","css/app.css?v=18","js/app.js?v=18","js/art.js?v=18","js/scene.js?v=18","js/study.js?v=18","js/audio.js?v=18","js/voice-lexicon.js?v=18","js/voice-text.js?v=18","js/voice.js?v=18","js/extras.js?v=18","js/pager.js?v=18","js/follow.js?v=18","js/study2.js?v=18","css/study2.css?v=18","js/appearance.js?v=18","css/extras.css?v=18","css/pager.css?v=18","css/appearance.css?v=18","js/journal.js?v=18","css/journal.css?v=18","js/today2.js?v=18","js/today-verses.js?v=18","css/today2.css?v=18","data/plan.json","data/translations.json","manifest.webmanifest","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(SHELL).then(function(c){return c.addAll(FILES.map(function(f){return new Request(f,{cache:"reload"})}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return /^shell-/.test(k)&&k!==SHELL}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){
  var req=e.request,url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==location.origin)return;
  var p=url.pathname,rel=url.href.slice(self.registration.scope.length)||"./";
  if(/\/data\/commentary\//.test(p)||/\/data\/study\/manifest\.json$/.test(p))return; // page manages these (network first, cache when offline)
  if(/\/data\/bible\//.test(p)||/\/data\/study\//.test(p)||/\/data\/tts\//.test(p)||/\/vendor\/tts\//.test(p)){
    e.respondWith(caches.match(req,{ignoreSearch:true}).then(function(hit){return hit||fetch(req)}));return}
  // Shell and everything else: answer from cache at once, refresh in the background.
  e.respondWith(caches.open(SHELL).then(function(c){return c.match(req,{ignoreSearch:p.endsWith("/")||p.endsWith("index.html")}).then(function(hit){
    var net=fetch(req).then(function(r){if(r.ok&&FILES.indexOf(rel)>=0)c.put(req,r.clone());return r}).catch(function(){return hit||c.match("index.html")});
    return hit||net})}))});
