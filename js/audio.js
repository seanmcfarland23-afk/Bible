/* Recorded BSB narration (public domain, Barry Hays), streamed or saved from the publisher's own site, never from this repository. */
(function(){
"use strict";
var A=window.BibleApp,h=A.h,add=A.add,CANON=A.CANON,CHAPTERS=A.CHAPTERS;
var BASE="https://openbible.com/audio/hays/",CACHE="audio-v1",KEY="bibleapp.audioabbr";
// Candidate file abbreviations per book; the first that loads is remembered.
var AB=[["Gen"],["Exo","Exod"],["Lev"],["Num"],["Deu","Deut"],["Jos","Josh"],["Jdg","Judg"],["Rut","Ruth"],["1Sa","1Sam"],["2Sa","2Sam"],["1Ki","1Kgs"],["2Ki","2Kgs"],["1Ch","1Chr"],["2Ch","2Chr"],["Ezr","Ezra"],["Neh"],["Est","Esth"],["Job"],["Psa","Ps"],["Pro","Prov"],["Ecc","Eccl"],["Sng","Son","Sos"],["Isa"],["Jer"],["Lam"],["Eze","Ezk"],["Dan"],["Hos"],["Joe","Jol"],["Amo","Amos"],["Oba","Obd"],["Jon","Jnh"],["Mic"],["Nah","Nam"],["Hab"],["Zep","Zeph"],["Hag"],["Zec","Zech"],["Mal"],
  ["Mat","Matt"],["Mar","Mrk","Mark"],["Luk","Luke"],["Joh","Jhn","John"],["Act","Acts"],["Rom"],["1Co","1Cor"],["2Co","2Cor"],["Gal"],["Eph"],["Phi","Php","Phil"],["Col"],["1Th","1Thess"],["2Th","2Thess"],["1Ti","1Tim"],["2Ti","2Tim"],["Tit","Titus"],["Phm","Phlm","Phl"],["Heb"],["Jas","Jam"],["1Pe","1Pet"],["2Pe","2Pet"],["1Jo","1Jn","1John"],["2Jo","2Jn","2John"],["3Jo","3Jn","3John"],["Jud","Jude","Jde"],["Rev"]];
var known={};try{known=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
function pad(n,w){n=String(n);while(n.length<w)n="0"+n;return n}
function url(b,c,ab){return BASE+"BSB_"+pad(b,2)+"_"+ab+"_"+pad(c,3)+"_H.mp3"}
function cands(b){var k=known[b];return k?[k].concat(AB[b-1].filter(function(x){return x!==k})):AB[b-1].slice()}

var el=new Audio();el.preload="auto";
var P={q:[],i:0,label:"",bar:null,sleepT:null,sleepAt:0,objURL:null,try:0};
function cachedURL(b,c){if(!window.caches)return Promise.resolve(null);
  return caches.open(CACHE).then(function(cc){return Promise.all(cands(b).map(function(ab){return cc.match(url(b,c,ab))})).then(function(rs){var r=rs.find(function(x){return x&&x.type!=="opaque"});return r?r.blob():null})}).then(function(bl){return bl?URL.createObjectURL(bl):null})}
function load(){var it=P.q[P.i];if(!it){stop();return}P.try=0;
  if(P.objURL){URL.revokeObjectURL(P.objURL);P.objURL=null}
  cachedURL(it.b,it.c).then(function(local){if(local){P.objURL=local;el.src=local}else el.src=url(it.b,it.c,cands(it.b)[0]);el.playbackRate=rate();el.play().catch(function(){});update();media()})}
el.addEventListener("error",function(){var it=P.q[P.i];if(!it||P.objURL)return;var cs=cands(it.b);P.try++;
  if(P.try<cs.length){el.src=url(it.b,it.c,cs[P.try]);el.play().catch(function(){})}
  else{A.toast(navigator.onLine?"Couldn't load the recording for "+CANON[it.b-1]+" "+it.c+".":"This chapter's recording isn't saved offline.",4000);stop()}});
el.addEventListener("playing",function(){var it=P.q[P.i];if(it&&!P.objURL){var m=el.currentSrc.match(/BSB_\d+_([^_]+)_/);if(m&&known[it.b]!==m[1]){known[it.b]=m[1];localStorage.setItem(KEY,JSON.stringify(known))}}update()});
el.addEventListener("pause",update);
el.addEventListener("ended",function(){if(P.sleepAt===-1){stop();A.toast("Sleep timer: stopped at the end of the chapter.");return}P.i++;
  // Keep reading: add the next chapter (and book) when the passage runs out.
  if(P.i>=P.q.length&&A.state().settings.keepReading){var last=P.q[P.q.length-1],n=last&&A.nextCh(last.b,last.c);if(n){P.q.push({b:n[0],c:n[1]});if(A.followChapter)A.followChapter(n[0],n[1])}}
  if(P.i<P.q.length)load();else stop()});
el.addEventListener("timeupdate",function(){if(P.bar){var t=P.bar.querySelector(".pos");if(t)t.textContent=fmtT(el.currentTime)+" / "+fmtT(el.duration)+(P.sleepAt>0?" · sleep "+new Date(P.sleepAt).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):P.sleepAt===-1?" · stops after this chapter":"")}});
function fmtT(s){if(!isFinite(s))return "–";s=Math.floor(s);return Math.floor(s/60)+":"+pad(s%60,2)}
function rate(){return (A.state().settings.arate)||1}
function play(items,label){if(A.stopSpeech)A.stopSpeech();else{try{speechSynthesis.cancel()}catch(e){}}document.querySelectorAll(".player").forEach(function(x){x.remove()});
  P.q=items;P.i=0;P.label=label;bar();load()}
function stop(){el.pause();clearTimeout(P.sleepT);P.sleepAt=0;if(P.bar){P.bar.remove();P.bar=null}document.body.classList.remove("playing")}
function bar(){if(P.bar)P.bar.remove();
  var r=h("select",{"aria-label":"Speed"},[0.75,0.9,1,1.1,1.25,1.5,1.75,2].map(function(x){return h("option",{value:x,text:x+"×"})}));r.value=String(rate());
  r.onchange=function(){var s=A.state();s.settings.arate=Number(r.value);A.save();el.playbackRate=Number(r.value)};
  var sl=h("select",{"aria-label":"Sleep timer"},h("option",{value:"0",text:"Sleep: off"}),h("option",{value:"-1",text:"End of chapter"}),[10,15,20,30,45,60].map(function(m){return h("option",{value:m,text:m+" min"})}));
  sl.onchange=function(){clearTimeout(P.sleepT);var m=Number(sl.value);P.sleepAt=m>0?Date.now()+m*6e4:m;if(m>0)P.sleepT=setTimeout(function(){stop();A.toast("Sleep timer ended playback.")},m*6e4)};
  P.bar=h("div",{class:"player",role:"region","aria-label":"Recorded narration"},
    h("button",{"aria-label":"Back 15 seconds",onclick:function(){el.currentTime=Math.max(0,el.currentTime-15)},text:"−15"}),
    h("button",{class:"pp","aria-label":"Play or pause",onclick:function(){if(el.paused)el.play();else el.pause()},text:"❚❚"}),
    h("button",{"aria-label":"Next chapter",onclick:function(){if(P.i<P.q.length-1){P.i++;load()}},text:"››"}),
    h("div",{class:"t"},h("span",{class:"lab"}),h("small",{class:"pos"})),r,sl,A.keepReadingButton?A.keepReadingButton():null,h("button",{"aria-label":"Stop",onclick:stop,text:"✕"}));
  document.body.appendChild(P.bar);document.body.classList.add("playing")}
function update(){if(!P.bar)return;var it=P.q[P.i];P.bar.querySelector(".pp").textContent=el.paused?"▶":"❚❚";P.bar.querySelector(".lab").textContent=it?CANON[it.b-1]+" "+it.c+" · BSB recording":P.label}
function media(){if(!("mediaSession" in navigator))return;var it=P.q[P.i];if(!it)return;
  navigator.mediaSession.metadata=new MediaMetadata({title:CANON[it.b-1]+" "+it.c,artist:"Berean Standard Bible",album:P.label,artwork:[{src:"icons/icon-512.png",sizes:"512x512",type:"image/png"}]});
  try{navigator.mediaSession.setActionHandler("nexttrack",function(){if(P.i<P.q.length-1){P.i++;load()}});navigator.mediaSession.setActionHandler("previoustrack",function(){if(P.i>0){P.i--;load()}});
    navigator.mediaSession.setActionHandler("seekbackward",function(){el.currentTime=Math.max(0,el.currentTime-15)});navigator.mediaSession.setActionHandler("seekforward",function(){el.currentTime+=15})}catch(e){}}

function playRange(b,c1,c2,label){var q=[];for(var c=c1;c<=c2;c++)q.push({b:b,c:c});play(q,label||CANON[b-1]+" "+c1+(c2>c1?"–"+c2:""))}

// ----- Offline download, book by book, straight from the publisher -----
function fetchOne(cc,b,c){var cs=cands(b);
  return (function tryAt(i){if(i>=cs.length)return Promise.reject(new Error("missing"));var u=url(b,c,cs[i]);
    return cc.match(u).then(function(hit){if(hit&&hit.type!=="opaque")return true;
      return fetch(u,{mode:"cors"}).then(function(r){if(!r.ok){if(r.status===404)return tryAt(i+1);throw new Error("http "+r.status)}known[b]=cs[i];localStorage.setItem(KEY,JSON.stringify(known));return cc.put(u,r).then(function(){return true})})})})(0)}
function downloadBook(b,st,pg){if(!window.caches)return Promise.resolve();var n=CHAPTERS[b-1],done=0;st.textContent="Downloading…";
  return caches.open(CACHE).then(function(cc){return Array.from({length:n},function(_,i){return i+1}).reduce(function(p,c){return p.then(function(){return fetchOne(cc,b,c).then(function(){done++;st.textContent=done+" of "+n+" chapters";pg.firstChild.style.width=(done/n*100)+"%"})})},Promise.resolve())})
    .then(function(){st.textContent="Offline ✓"},function(e){st.textContent=e&&e.name==="TypeError"?"The publisher's site doesn't allow saving from this app; it will stream instead.":"Stopped – check your connection";throw e})}
function bookStatus(b){if(!window.caches)return Promise.resolve(0);return caches.open(CACHE).then(function(cc){return cc.keys()}).then(function(ks){var re=new RegExp("BSB_"+pad(b,2)+"_");return ks.filter(function(r){return re.test(r.url)}).length})}
function removeBook(b){return caches.open(CACHE).then(function(cc){return cc.keys().then(function(ks){var re=new RegExp("BSB_"+pad(b,2)+"_");return Promise.all(ks.filter(function(r){return re.test(r.url)}).map(function(r){return cc.delete(r)}))})})}
function moreSection(){
  var sec=h("section",{class:"card"},h("h3",{text:"Recorded narration (BSB)"}),
    h("p",{class:"note",style:"margin:0",text:"The Berean Standard Bible read by Barry Hays, dedicated to the public domain and streamed from the publisher (openbible.com). Save books for offline listening here; a chapter is about 2–6 MB."}));
  var sel=h("select",{class:"f","aria-label":"Book to save or play"},CANON.map(function(n,i){return h("option",{value:i+1,text:n+" ("+CHAPTERS[i]+" ch.)"})}));
  var s=A.state();var cur=s.progress?A.reading(Math.min(s.progress.idx,515)).canon:40;sel.value=cur;
  var st=h("span",{class:"note"}),pg=h("div",{class:"prog"},h("i",{}));
  function refresh(){var b=Number(sel.value);bookStatus(b).then(function(n){st.textContent=n>=CHAPTERS[b-1]?"Offline ✓":n?n+" of "+CHAPTERS[b-1]+" chapters saved":"Streams online";pg.firstChild.style.width=(Math.min(1,n/CHAPTERS[b-1])*100)+"%"})}
  sel.onchange=refresh;refresh();
  add(sec,sel,pg,st,h("div",{class:"row"},h("button",{class:"btn small gold",onclick:function(){downloadBook(Number(sel.value),st,pg).catch(function(){})},text:"Save this book"}),
    h("button",{class:"btn small plain",onclick:function(){removeBook(Number(sel.value)).then(refresh)},text:"Remove"}),
    h("button",{class:"btn small plain",onclick:function(){playRange(Number(sel.value),1,CHAPTERS[Number(sel.value)-1])},text:"Play"})));
  return sec}

window.Recorded={playRange:playRange,moreSection:moreSection,stop:stop,audio:el,current:function(){return P.bar?P.q[P.i]:null}};
})();
