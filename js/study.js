/* Study tools: original-language words, lexicon, cross-references, classic commentaries. */
(function(){
"use strict";
var A=window.BibleApp,h=A.h,add=A.add,CANON=A.CANON;
var CACHE="study-v1",MAN=null,LEX={},mem={};
function fetchJSON(path){if(mem[path])return mem[path];var p=A.fetchCached(CACHE,"data/study/"+path).then(function(r){return r.json()});mem[path]=p;p.catch(function(){delete mem[path]});return p}
function manifest(){return MAN?Promise.resolve(MAN):fetch("data/study/manifest.json").then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(m){MAN=m;return m}).catch(function(){
  return window.caches?caches.open(CACHE).then(function(c){return c.match("data/study/manifest.json")}).then(function(r){if(!r)throw new Error("no manifest");return r.json()}).then(function(m){MAN=m;return m}):Promise.reject()})}
// keep the manifest offline too
function cacheManifest(){if(!window.caches)return;caches.open(CACHE).then(function(c){return fetch("data/study/manifest.json").then(function(r){if(r.ok)return c.put("data/study/manifest.json",r)})}).catch(function(){})}
function lexFor(s){var f=s[0]==="G"?"lexicon-greek.json":"lexicon-hebrew.json";return fetchJSON(f).then(function(L){return L[s]||L[s.replace(/[A-Z]$/,"")]||null})}
function words(canon,ch,v){return fetchJSON("words/"+canon+".json").then(function(B){return (B[ch-1]||[])[v-1]||[]})}
function xrefs(canon,ch,v){return fetchJSON("xref/"+canon+".json").then(function(X){return X[ch+":"+v]||[]})}
function parseRef(s){var a=s.split("-"),p=a[0].split(".").map(Number),o={b:p[0],c:p[1],v:p[2]};if(a[1]){var e=a[1].split(".").map(Number);if(e.length===2){o.ec=e[0];o.ev=e[1]}else{o.ec=o.c;o.ev=e[0]}}return o}
function refLabel(o){return CANON[o.b-1]+" "+o.c+":"+o.v+(o.ev?(o.ec!==o.c?"–"+o.ec+":"+o.ev:"–"+o.ev):"")}
// Commentary keys: "0" book intro, "c" chapter intro, "c:v", "c:v1-v2", "c1:v1-c2:v2"
function keyRange(k){if(k==="0")return {intro:"book"};var m=k.match(/^(\d+)$/);if(m)return {intro:"chapter",c:+m[1]};
  m=k.match(/^(\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/);if(!m)return null;var c1=+m[1],v1=+m[2],c2=m[3]?+m[3]:c1,v2=m[4]?+m[4]:v1;return {c1:c1,v1:v1,c2:c2,v2:v2}}
function covers(r,c,v){if(!r||r.intro)return false;var a=r.c1*1000+r.v1,b=r.c2*1000+r.v2,x=c*1000+v;return x>=a&&x<=b}
function commEntries(code,canon,c,v){return fetchJSON("commentary/"+code+"/"+canon+".json").then(function(D){var out=[];Object.keys(D).forEach(function(k){var r=keyRange(k);if(covers(r,c,v))out.push({k:k,r:r,html:D[k]})});
  out.sort(function(x,y){return (x.r.c2*1000+x.r.v2-x.r.c1*1000-x.r.v1)-(y.r.c2*1000+y.r.v2-y.r.c1*1000-y.r.v1)});
  if(!out.length&&D[String(c)])out.push({k:String(c),r:{intro:"chapter",c:c},html:D[String(c)]});return out})}
function keyLabel(k){var r=keyRange(k);if(!r)return k;if(r.intro==="book")return "Introduction";if(r.intro==="chapter")return "Chapter "+r.c;return r.c1+":"+r.v1+(r.c2!==r.c1?"–"+r.c2+":"+r.v2:r.v2!==r.v1?"–"+r.v2:"")}
function plain(html){var d=document.createElement("div");d.innerHTML=A.safeHTML(html);return d.textContent}
function cname(code){var c=MAN&&MAN.commentaries.find(function(x){return x.code===code});return c?c.author:code}
// Lexicon entries use the em dash; the app shows a spaced en dash instead.
function dash(t){return String(t).replace(/\s*\u2014\s*/g," \u2013 ")}
function stem(w){return w.toLowerCase().replace(/[^a-z]/g,"").replace(/(ing|ed|es|s)$/,"")}

// ----- Verse sheet tools -----
function verseTools(canon,ch,v){
  var box=h("div",{style:"display:flex;flex-direction:column;gap:12px"});
  var wBox=h("div",{}),xBox=h("div",{}),cBox=h("div",{});
  add(box,h("div",{class:"lbl",text:canon>=40?"Greek":"Hebrew"}),wBox,h("div",{class:"lbl",text:"Cross-references"}),xBox,h("div",{class:"lbl",text:"Classic commentaries"}),cBox);
  wBox.appendChild(h("span",{class:"note",text:"Loading…"}));
  words(canon,ch,v).then(function(W){wBox.textContent="";
    var chips=h("div",{style:"display:flex;flex-wrap:wrap;gap:6px",dir:"auto"});
    W.forEach(function(w){chips.appendChild(h("button",{class:"chip",style:"flex-direction:column;align-items:flex-start;gap:0;border-radius:8px;text-align:left;cursor:pointer","data-g":(w[3]||"").toLowerCase(),onclick:function(){wordSheet(w,canon,ch,v)}},
      h("span",{style:"font-size:17px",lang:canon>=40?"grc":"hbo",text:w[0]}),h("span",{style:"font-size:12px;color:var(--pale)",dir:"ltr",text:w[1]}),h("span",{style:"font-size:12px;color:var(--mute)",dir:"ltr",text:w[3]||""})))});
    wBox.appendChild(h("div",{class:"note",style:"margin-bottom:6px",text:"Tap a word in the verse above, or a word here."}));wBox.appendChild(chips);
    // make the English verse in the sheet tappable
    var sheet=wBox.closest(".sheet"),vt=sheet&&sheet.children[1];
    if(vt&&!vt.dataset.split){vt.dataset.split=1;var txt=vt.textContent;vt.textContent="";txt.split(/(\s+)/).forEach(function(tok){if(/^\s+$/.test(tok)||!tok){vt.appendChild(document.createTextNode(tok));return}
      vt.appendChild(h("span",{style:"cursor:pointer;border-bottom:1px dotted rgba(240,217,150,.4)",text:tok,onclick:function(){var s=stem(tok);if(!s)return;
        var best=W.find(function(w){return (w[3]||"").toLowerCase().split(/[^a-z]+/).some(function(g){return g&&stem(g)===s})});
        if(best)wordSheet(best,canon,ch,v);else A.toast("No single word matches – pick from the list below.")}}))})}
  }).catch(function(){wBox.textContent="";wBox.appendChild(offlineNote("Greek and Hebrew words"))});
  xrefs(canon,ch,v).then(function(X){xBox.textContent="";if(!X.length){xBox.appendChild(h("span",{class:"note",text:"None listed for this verse."}));return}
    var list=h("div",{class:"list"});X.slice(0,8).forEach(function(s){var o=parseRef(s),preview=h("div",{class:"m"});
      list.appendChild(h("a",{href:"#/bible/"+o.b+"/"+o.c+"/"+o.v,style:"flex-direction:column"},h("strong",{text:refLabel(o)}),preview));
      A.chapterVerses("BSB",o.b,o.c).then(function(vs){var t=vs&&vs.find(function(x){return x.n===o.v});if(t)preview.textContent=t.t+(o.ev?" …":"")}).catch(function(){})});
    xBox.appendChild(list);if(X.length>8)xBox.appendChild(h("a",{class:"note",href:"#/xref/"+canon+"/"+ch+"/"+v,text:"All "+X.length+" cross-references"}))
  }).catch(function(){xBox.textContent="";xBox.appendChild(offlineNote("Cross-references"))});
  manifest().then(function(M){var list=h("div",{class:"list"});cBox.appendChild(list);
    M.commentaries.filter(function(c){return c.coverage.indexOf(canon)>=0}).forEach(function(c){
      var row=h("a",{href:"#/comm/"+c.code+"/"+canon+"/"+ch+"/"+v,style:"flex-direction:column"},h("strong",{text:c.author}),h("div",{class:"m",text:"…"}));list.appendChild(row);
      commEntries(c.code,canon,ch,v).then(function(E){var m=row.querySelector(".m");if(!E.length){m.textContent="Nothing on this verse";row.style.opacity=.6;return}m.textContent=keyLabel(E[0].k)+" · "+plain(E[0].html).slice(0,140)+"…"})
        .catch(function(){row.querySelector(".m").textContent=navigator.onLine?"Couldn't load":"Not downloaded – available online or after download in More"})})
  }).catch(function(){cBox.appendChild(offlineNote("Commentaries"))});
  return box}
function offlineNote(what){return h("span",{class:"note",text:what+" aren't saved on this phone yet. Connect once, or download them under More › Study library."})}

function wordSheet(w,canon,ch,v){
  var body=h("div",{style:"display:flex;flex-direction:column;gap:8px"},h("div",{class:"note",text:"Loading…"}));
  A.openSheet(h("div",{style:"display:flex;align-items:baseline;gap:12px;flex-wrap:wrap"},h("span",{style:"font-size:30px",lang:canon>=40?"grc":"hbo",text:w[0]}),h("span",{style:"color:var(--pale);font-size:18px",text:w[1]})),
    h("div",{class:"sub",text:CANON[canon-1]+" "+ch+":"+v+" · in context: “"+(w[3]||"")+"”"+(w[4]?" · "+parseMorph(w[4],canon>=40):"")}),body);
  lexFor(w[2]).then(function(L){body.textContent="";body.appendChild(lexView(w[2],L,canon,ch,v))}).catch(function(){body.textContent="";body.appendChild(offlineNote("The lexicon"))})}
function lexView(s,L,canon,ch,v){var el=h("div",{style:"display:flex;flex-direction:column;gap:8px"});
  if(!L){el.appendChild(h("p",{class:"note",text:"No dictionary entry for "+s+"."}));return el}
  el.appendChild(h("div",{},h("span",{style:"font-size:24px",lang:s[0]==="G"?"grc":"hbo",text:L.w}),"  ",h("span",{style:"color:var(--pale)",text:L.t||""}),L.p?h("span",{class:"sub",text:"  ("+L.p+")"}):null,h("span",{class:"pill",style:"margin-left:8px",text:s})));
  el.appendChild(h("div",{style:"font-size:18px;color:var(--ivory)",text:dash(L.d||"")}));
  if(L.l)el.appendChild(h("div",{style:"font-size:15px;color:var(--mute);line-height:1.5",text:dash(L.l)}));
  el.appendChild(h("a",{class:"btn small plain",href:"#/word/"+s+(canon?"?b="+canon+"&c="+ch+"&v="+v:""),text:"Where else it appears in "+(canon?CANON[canon-1]:"this book")}));
  return el}
var NOUN={N:"noun",V:"verb",A:"adjective",T:"article",P:"pronoun",PREP:"preposition",CONJ:"conjunction",ADV:"adverb",PRT:"particle",INJ:"interjection"};
function parseMorph(m,greek){if(!greek)return m;var head=m.split("-")[0];return (NOUN[head]||head)+" ("+m+")"}

// ----- Pages -----
function render(route,parts,app){
  var q=new URLSearchParams((location.hash.split("?")[1])||"");
  if(route==="word")return wordPage(app,parts[1],Number(q.get("b"))||null,Number(q.get("c"))||null,Number(q.get("v"))||null);
  if(route==="comm")return commPage(app,parts[1],Number(parts[2]),Number(parts[3])||1,Number(parts[4])||1);
  if(route==="xref")return xrefPage(app,Number(parts[1]),Number(parts[2]),Number(parts[3]))}
function back(app){add(app,h("div",{style:"margin-top:16px"},h("a",{href:"javascript:history.back()",class:"note",text:"‹ Back"})))}
function wordPage(app,s,b,c,v){
  s=(s||"").toUpperCase();back(app);
  var card=h("section",{class:"card"},h("div",{class:"note",text:"Loading "+s+"…"}));add(app,card);
  var occ=h("section",{class:"card"});add(app,occ);
  if(!b){var st=A.state();b=st.progress?A.reading(Math.min(st.progress.idx,515)).canon:(s[0]==="G"?40:1)}
  if((s[0]==="G")!==(b>=40))b=s[0]==="G"?40:1;
  lexFor(s).then(function(L){card.textContent="";card.appendChild(h("h3",{text:s[0]==="G"?"Greek":"Hebrew"}));card.appendChild(lexView(s,L,null))}).catch(function(){card.textContent="";card.appendChild(offlineNote("The lexicon"))});
  occ.appendChild(h("h3",{text:"In "+CANON[b-1]}));
  fetchJSON("words/"+b+".json").then(function(B){var base=s.replace(/[A-Z]$/,""),hits=[];
    B.forEach(function(chv,ci){chv.forEach(function(ws,vi){ws.forEach(function(w){if(w[2]===s||w[2].replace(/[A-Z]$/,"")===base)hits.push({c:ci+1,v:vi+1,w:w})})})});
    occ.appendChild(h("div",{class:"note",text:hits.length+" time"+(hits.length===1?"":"s")+" in "+CANON[b-1]+"."}));
    var list=h("div",{class:"list"});hits.slice(0,200).forEach(function(x){var pv=h("div",{class:"m"});
      list.appendChild(h("a",{href:"#/bible/"+b+"/"+x.c+"/"+x.v,style:"flex-direction:column"+(x.c===c&&x.v===v?";border-left:4px solid var(--gold)":"")},h("strong",{text:CANON[b-1]+" "+x.c+":"+x.v+" · "+x.w[0]+" “"+x.w[3]+"”"}),pv))});
    occ.appendChild(list);
    // previews (BSB) for the first 40
    hits.slice(0,40).forEach(function(x,i){A.chapterVerses("BSB",b,x.c).then(function(vs){var t=vs&&vs.find(function(y){return y.n===x.v});if(t)list.children[i].querySelector(".m").textContent=t.t}).catch(function(){})})
  }).catch(function(){occ.appendChild(offlineNote("Greek and Hebrew words"))})}

function commPage(app,code,b,c,v){
  back(app);
  manifest().then(function(M){
    var info=M.commentaries.find(function(x){return x.code===code});
    var sel=h("select",{class:"f",style:"width:auto"},M.commentaries.filter(function(x){return x.coverage.indexOf(b)>=0}).map(function(x){return h("option",{value:x.code,text:x.author})}));sel.value=code;
    sel.onchange=function(){A.go("#/comm/"+sel.value+"/"+b+"/"+c+"/"+v)};
    add(app,h("div",{class:"row",style:"justify-content:space-between"},h("h2",{text:CANON[b-1]+" "+c+":"+v}),sel));
    if(info)add(app,h("div",{class:"note",text:info.name+(info.years?" · "+info.years:"")}));
    var page=h("article",{class:"page"});add(app,page);
    if(!info||info.coverage.indexOf(b)<0){page.appendChild(h("p",{text:"This commentary doesn't cover "+CANON[b-1]+"."}));return}
    page.appendChild(h("p",{class:"note",style:"color:#5b6478",text:"Loading…"}));
    fetchJSON("commentary/"+code+"/"+b+".json").then(function(D){
      var keys=Object.keys(D),E=keys.filter(function(k){return covers(keyRange(k),c,v)});
      page.textContent="";
      if(!E.length){var intro=D[String(c)];if(intro)E=[String(c)];}
      if(!E.length){page.appendChild(h("p",{text:"Nothing in this commentary on "+CANON[b-1]+" "+c+":"+v+"."}))}
      var bar=h("div",{class:"row",style:"margin:-4px 0 10px"},h("button",{class:"btn small plain",style:"background:var(--navy);color:var(--pale)",onclick:function(){var q=[];page.querySelectorAll("p").forEach(function(p){var t=p.textContent.trim();if(t)q.push({t:t,pos:cname(code)})});A.speakQueue(q,cname(code)+" on "+CANON[b-1]+" "+c+":"+v)},text:"Listen"}));
      page.appendChild(bar);
      E.forEach(function(k){page.appendChild(h("h3",{text:keyLabel(k)}));page.appendChild(h("div",{html:A.safeHTML(D[k])}))});
      // neighbours
      var ordered=keys.map(function(k){return {k:k,r:keyRange(k)}}).filter(function(x){return x.r&&!x.r.intro}).sort(function(x,y){return x.r.c1*1000+x.r.v1-(y.r.c1*1000+y.r.v1)});
      var i=ordered.findIndex(function(x){return E.indexOf(x.k)>=0}),nav=h("div",{class:"row",style:"justify-content:space-between;margin-top:10px"});
      if(i>0){var p=ordered[i-1].r;nav.appendChild(h("a",{class:"btn small plain",href:"#/comm/"+code+"/"+b+"/"+p.c1+"/"+p.v1,text:"‹ "+keyLabel(ordered[i-1].k)}))}else nav.appendChild(h("span"));
      var j=i;while(j>=0&&j<ordered.length-1&&E.indexOf(ordered[j].k)>=0)j++;
      if(j>i&&j<ordered.length&&E.indexOf(ordered[j].k)<0){var n=ordered[j].r;nav.appendChild(h("a",{class:"btn small plain",href:"#/comm/"+code+"/"+b+"/"+n.c1+"/"+n.v1,text:keyLabel(ordered[j].k)+" ›"}))}
      add(app,nav);
      if(D["0"])add(app,h("details",{class:"card"},h("summary",{text:"Introduction to "+CANON[b-1]}),h("div",{class:"page",style:"margin-top:10px",html:A.safeHTML(D["0"])})));
      add(app,h("a",{class:"btn small ghost",href:"#/bible/"+b+"/"+c+"/"+v,text:"Open "+CANON[b-1]+" "+c+":"+v}));
    }).catch(function(){page.textContent="";page.appendChild(h("p",{text:"This commentary isn't saved on this phone yet. Connect to the internet once, or download it under More › Study library."}))})
  }).catch(function(){add(app,offlineNote("Commentaries"))})}

function xrefPage(app,b,c,v){back(app);add(app,h("h2",{text:"Cross-references · "+CANON[b-1]+" "+c+":"+v}));
  var list=h("div",{class:"list"});add(app,list);
  xrefs(b,c,v).then(function(X){X.forEach(function(s){var o=parseRef(s),pv=h("div",{class:"m"});list.appendChild(h("a",{href:"#/bible/"+o.b+"/"+o.c+"/"+o.v,style:"flex-direction:column"},h("strong",{text:refLabel(o)}),pv));
    A.chapterVerses("BSB",o.b,o.c).then(function(vs){var t=vs&&vs.find(function(x){return x.n===o.v});if(t)pv.textContent=t.t}).catch(function(){})});
    add(app,h("p",{class:"note",text:"Cross-references from OpenBible.info (CC BY), ordered by usefulness votes."}))}).catch(function(){add(app,offlineNote("Cross-references"))})}

// ----- Search: classic commentaries already on this phone -----
function searchScopes(sel){sel.appendChild(h("option",{value:"classic",text:"Classic commentaries"}))}
function search(q,scope,re,sec){
  if(scope!=="classic"&&scope!=="all")return;
  var s=sec("Classic commentaries (saved on this phone)"),n=0;
  if(!window.caches){s.count.textContent="0";return}
  caches.open(CACHE).then(function(c){return c.keys()}).then(function(ks){
    var files=ks.map(function(r){return r.url}).filter(function(u){return /\/data\/study\/commentary\/[A-Z]+\/\d+\.json$/.test(u)});
    if(!files.length){s.list.appendChild(h("div",{class:"it note",text:"No commentaries downloaded yet (More › Study library)."}));s.count.textContent="0";return}
    return files.reduce(function(p,u){return p.then(function(){if(n>=150)return;var m=u.match(/commentary\/([A-Z]+)\/(\d+)\.json$/);
      return fetchJSON("commentary/"+m[1]+"/"+m[2]+".json").then(function(D){Object.keys(D).forEach(function(k){if(n>=150)return;var t=plain(D[k]),i=t.search(re);re.lastIndex=0;if(i<0)return;n++;
        var r=keyRange(k),cc=r&&!r.intro?r.c1:(r&&r.c)||1,vv=r&&!r.intro?r.v1:1;
        s.list.appendChild(h("a",{href:"#/comm/"+m[1]+"/"+m[2]+"/"+cc+"/"+vv,style:"flex-direction:column"},h("strong",{text:cname(m[1])+" · "+CANON[+m[2]-1]+" "+keyLabel(k)}),h("div",{class:"m",text:"…"+t.slice(Math.max(0,i-70),i+110)+"…"})))});s.count.textContent=n})})},Promise.resolve())
  }).then(function(){s.count.textContent=n>=150?"150+":n;if(!n&&!s.list.children.length)s.list.appendChild(h("div",{class:"it note",text:"No matches"}))})}

// ----- More: study library -----
function fmtMB(b){return b>=1048576?(b/1048576).toFixed(b>=10485760?0:1)+" MB":Math.max(1,Math.round(b/1024))+" KB"}
function moreSection(){
  var sec=h("section",{class:"card"},h("h3",{text:"Study library"}),h("p",{class:"note",style:"margin:0",text:"Study tools work online without downloading. To use them offline, download what you want here. Anything you open is also kept."}));
  var list=h("div",{class:"list"});sec.appendChild(list);
  manifest().then(function(M){cacheManifest();
    var items=M.packs.map(function(p){return {id:p.id,name:p.name,credit:p.credit,files:p.files,bytes:p.bytes}}).concat(M.commentaries.map(function(c){
      return {id:c.code,name:c.name,credit:c.author+(c.years?" ("+c.years+")":"")+" · covers "+c.coverage.length+" books · "+(c.license||"public domain"),files:c.coverage.map(function(b){return "commentary/"+c.code+"/"+b+".json"}),bytes:c.bytes,comm:c}}));
    items.forEach(function(it){var st=h("span",{class:"r",text:"…"}),pg=h("div",{class:"prog"},h("i",{}));
      var btns=h("div",{class:"row"},h("button",{class:"btn small plain",onclick:function(){dl(it,st,pg)},text:"Download ("+fmtMB(it.bytes)+")"}),h("button",{class:"btn small plain",onclick:function(){rm(it).then(function(){status(it,st,pg)})},text:"Remove"}));
      if(it.comm){btns.appendChild(h("button",{class:"btn small plain",onclick:function(){var st2=A.state(),b=st2.progress?A.reading(Math.min(st2.progress.idx,515)).canon:40;if(it.comm.coverage.indexOf(b)<0){A.toast("It doesn't cover the book you're reading.");return}dl({id:it.id,files:["commentary/"+it.id+"/"+b+".json"]},st,pg)},text:"Current book only"}))}
      list.appendChild(h("div",{class:"it",style:"flex-direction:column;gap:6px"},h("div",{style:"display:flex;justify-content:space-between;gap:8px"},h("span",{},it.name,h("div",{class:"m",text:it.credit})),st),pg,btns));status(it,st,pg)})
  }).catch(function(){list.appendChild(h("div",{class:"it note",text:"Connect to the internet once to see the study library."}))});
  return sec}
function status(it,st,pg){if(!window.caches)return;caches.open(CACHE).then(function(c){return Promise.all(it.files.map(function(f){return c.match("data/study/"+f).then(function(r){return !!r})}))}).then(function(have){var n=have.filter(Boolean).length;st.textContent=n===it.files.length?"Offline ✓":n?n+" of "+it.files.length+" files":"Online only";pg.firstChild.style.width=(n/it.files.length*100)+"%"})}
function dl(it,st,pg){if(!window.caches)return;var done=0;st.textContent="Downloading…";
  caches.open(CACHE).then(function(c){return it.files.reduce(function(p,f){return p.then(function(){var u="data/study/"+f;return c.match(u).then(function(hit){if(!hit)return fetch(u).then(function(r){if(!r.ok)throw 0;return c.put(u,r)})}).then(function(){done++;st.textContent=done+" of "+it.files.length;pg.firstChild.style.width=(done/it.files.length*100)+"%"})})},Promise.resolve())})
    .then(function(){st.textContent="Offline ✓"},function(){st.textContent="Stopped – check your connection"})}
function rm(it){Object.keys(mem).forEach(function(k){if(it.files.indexOf(k)>=0)delete mem[k]});return caches.open(CACHE).then(function(c){return Promise.all(it.files.map(function(f){return c.delete("data/study/"+f)}))})}

cacheManifest();
window.Study={verseTools:verseTools,render:render,searchScopes:searchScopes,search:search,moreSection:moreSection,
  // used by js/study2.js
  CACHE:CACHE,fetchJSON:fetchJSON,manifest:manifest,lexFor:lexFor,words:words,xrefs:xrefs,parseRef:parseRef,refLabel:refLabel,commEntries:commEntries,keyLabel:keyLabel,plain:plain,wordSheet:wordSheet,parseMorph:parseMorph};
})();
