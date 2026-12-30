/* Study while reading: interlinear Greek and Hebrew, cross-reference markers and a
   "Study this verse" panel, in the scroll reader and the page reader.
   Uses the data and lexicons of js/study.js (window.Study) and these hooks:
   BibleApp.hooks.reader / .verse and Pager.hooks.load / .text / .verse / .menu. */
(function(){
"use strict";
var A=window.BibleApp,ST=window.Study;if(!A||!ST)return;
var h=A.h,add=A.add,CANON=A.CANON;
function St(){return A.state()}
function cfg(){var s=St().settings,c=s.study2;if(!c||typeof c!=="object")c=s.study2={};if(!c.open)c.open={tr:true,w:true,x:true};return c}
var XR_MIN=20; // verses with the full list of 20 cross-references (about one verse in six) get a marker
var RANGE=/(\d)[\u2013\u2014](?=\d)/g;
function fixR(t){return String(t==null?"":t).replace(RANGE,"$1-")}
function refOf(c,ch,v){return CANON[c-1]+" "+ch+":"+v}
function isNT(c){return c>=40}

// ---------- Data (kept in memory once loaded; Study caches the files for offline) ----------
var WB={},XB={};
function loadWords(c){if(WB[c])return Promise.resolve(true);
  return ST.fetchJSON("words/"+c+".json").then(function(B){WB[c]=B;return true},function(){return false})}
function loadX(c){if(XB[c])return Promise.resolve(true);
  return ST.fetchJSON("xref/"+c+".json").then(function(X){XB[c]=X;return true},function(){return false})}
function wordsOf(c,ch,v){var B=WB[c];return B&&(B[ch-1]||[])[v-1]||[]}
function strong(c,ch,v){var X=XB[c];return !!X&&(X[ch+":"+v]||[]).length>=XR_MIN}
// Hebrew: keep the vowel points, drop the cantillation marks (much easier to read at this size).
function gloss(g){return g?String(g).replace(/<([^<>]*)>/g,"($1)"):"–"}
function clean(w,heb){return heb?String(w).replace(/[\u0591-\u05AF\u05BD]/g,""):w}

// ---------- Offline packs for one book ----------
function bookFiles(c){return ["words/"+c+".json",isNT(c)?"lexicon-greek.json":"lexicon-hebrew.json","xref/"+c+".json"]}
function have(files){if(!window.caches)return Promise.resolve(false);
  return caches.open(ST.CACHE).then(function(cc){return Promise.all(files.map(function(f){return cc.match("data/study/"+f).then(function(r){return !!r})}))}).then(function(a){return a.every(Boolean)},function(){return false})}
function save(files,prog){if(!window.caches)return Promise.reject(new Error("no cache"));var n=0;
  return caches.open(ST.CACHE).then(function(cc){return files.reduce(function(p,f){return p.then(function(){var u="data/study/"+f;
    return cc.match(u).then(function(hit){if(!hit)return fetch(u).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return cc.put(u,r)})}).then(function(){n++;if(prog)prog(n,files.length)})})},Promise.resolve())})}
function packRow(c){var st=h("span",{class:"s2-pst",text:"…"}),btn=h("button",{class:"btn small plain",hidden:true,text:"Save "+CANON[c-1]+" for offline"});
  var row=h("div",{class:"s2-pack"},h("div",{},h("b",{text:(isNT(c)?"Greek":"Hebrew")+" for "+CANON[c-1]}),st),btn);
  function check(){have(bookFiles(c)).then(function(ok){st.textContent=ok?"Saved on this phone":navigator.onLine?"Loads online · not saved for offline yet":"Not saved on this phone · connect to download";btn.hidden=ok||!navigator.onLine;row.classList.toggle("ok",ok)})}
  btn.onclick=function(){btn.disabled=true;st.textContent="Saving…";save(bookFiles(c),function(n,t){st.textContent="Saving "+n+" of "+t+"…"}).then(function(){btn.disabled=false;check();A.toast("Saved for offline")},function(){btn.disabled=false;st.textContent="Couldn't download – check your connection"})};
  check();return row}

// ---------- Word blocks ----------
function wordBtn(w,c,ch,v,onTap){var heb=!isNT(c);
  return h("button",{type:"button",class:"s2-w","aria-label":w[1]+", "+(w[3]||""),onclick:function(e){e.stopPropagation();e.preventDefault();onTap(w,this)}},
    h("span",{class:"s2-o",lang:heb?"hbo":"grc",dir:heb?"rtl":"ltr",text:clean(w[0],heb)}),
    h("span",{class:"s2-t",dir:"ltr",text:w[1]||""}),
    h("span",{class:"s2-g",dir:"ltr",text:gloss(w[3])}))}
function wordRow(W,c,ch,v,onTap,cont){var heb=!isNT(c),row=h("span",{class:"s2-ws"+(heb?" heb":""),dir:heb?"rtl":"ltr"});
  if(cont)row.appendChild(h("span",{class:"s2-cont",dir:"ltr",text:cont}));
  W.forEach(function(w){row.appendChild(wordBtn(w,c,ch,v,onTap))});return row}
function openWord(c,ch,v){return function(w){ST.wordSheet(w,c,ch,v)}}
function marker(c,ch,v,letter){return h("button",{type:"button",class:"s2-xm","aria-label":"Cross-references for "+refOf(c,ch,v),text:letter,
  onclick:function(e){e.stopPropagation();e.preventDefault();xrefSheet(c,ch,v)}})}
function letterFor(c,ch,v){var X=XB[c],n=0;for(var i=1;i<v;i++)if((X[ch+":"+i]||[]).length>=XR_MIN)n++;return String.fromCharCode(97+n%26)}

// ---------- Scroll reader ----------
A.hooks.reader.push(function(body,info){
  if(!body){var row=info.head&&info.head.querySelector(".row");if(!row)return;var esv=row.querySelector(".esv"),on=cfg().il||cfg().xr;
    var b=h("button",{type:"button",class:(info.reading!=null?"btn small plain":"s2-hl")+" s2-tb"+(on?" on":""),"aria-label":"Study tools: original language and cross-references",title:"Study tools",
      onclick:function(){toolsSheet(info.canon,function(){A.render()})}},h("span",{class:"s2-glyph","aria-hidden":"true",html:"α<i>א</i>"}),info.reading!=null?h("span",{text:"Study"}):null);
    row.insertBefore(b,esv||null);
    // start loading now, alongside the chapter text, so the verses can be built in one go
    var c0=cfg();if(c0.il)loadWords(info.canon);if(c0.xr)loadX(info.canon);return}
  var c=cfg(),canon=info.canon;if(!c.il&&!c.xr)return;
  var wantIL=c.il&&info.mode!=="grid";
  function run(okW,okX){if(!body.isConnected)return;
    if(wantIL&&!okW)body.insertBefore(missNote(canon,function(){A.render()}),body.firstChild);
    var counts={};
    body.querySelectorAll(".vs[data-v]").forEach(function(el){var k=el.getAttribute("data-v").split(".").map(Number),ch=k[1],v=k[2];if(k[0]!==canon)return;
      var mk=null;if(okX&&strong(canon,ch,v)){counts[ch]=(counts[ch]||0)+1;mk=marker(canon,ch,v,String.fromCharCode(97+(counts[ch]-1)%26))}
      if(wantIL&&okW)enhanceIL(el,canon,ch,v,mk);else if(mk&&!el.querySelector(".s2-xm")){var nm=el.querySelector(".nm");el.insertBefore(mk,nm)}})}
  // Already in memory: build now, before the reader scrolls to a verse.
  if((!wantIL||WB[canon])&&(!c.xr||XB[canon])){run(!!WB[canon],!!XB[canon]);return}
  Promise.all([wantIL?loadWords(canon):Promise.resolve(false),c.xr?loadX(canon):Promise.resolve(false)]).then(function(ok){
    var keep=anchorOf(body);run(ok[0],ok[1]);restore(keep)})});
// Keep the verse at the top of the screen where it was while the layout grows.
function anchorOf(body){var sel=body.querySelector(".vs.sel");if(sel)return {el:sel,center:true};
  var vs=body.querySelectorAll(".vs[data-v]");for(var i=0;i<vs.length;i++){var r=vs[i].getBoundingClientRect();if(r.bottom>60)return {el:vs[i],top:r.top}}return null}
function restore(a){if(!a||!a.el.isConnected)return;if(a.center){a.el.scrollIntoView({block:"center"});return}
  var d=a.el.getBoundingClientRect().top-a.top;if(Math.abs(d)<1)return;var sc=document.getElementById("app"),t0=a.el.getBoundingClientRect().top;
  if(sc)sc.scrollTop+=d;if(Math.abs(a.el.getBoundingClientRect().top-t0)<1)window.scrollBy(0,d)}
function enhanceIL(el,c,ch,v,mk){if(el.hasAttribute("data-il"))return;el.setAttribute("data-il","");
  var en=h("span",{class:"s2-en"});while(el.firstChild)en.appendChild(el.firstChild);
  var nm=en.querySelector(".nm");if(mk)en.insertBefore(mk,nm);
  el.appendChild(en);var W=wordsOf(c,ch,v);if(W.length)el.appendChild(wordRow(W,c,ch,v,openWord(c,ch,v)))}
function missNote(c,after){var box=h("div",{class:"s2-miss"},h("p",{text:"The "+(isNT(c)?"Greek":"Hebrew")+" words for "+CANON[c-1]+" aren't saved on this phone yet"+(navigator.onLine?".":", and you're offline. Connect once to download them.")}));
  if(navigator.onLine){var b=h("button",{class:"btn small plain",text:"Download "+CANON[c-1]});b.onclick=function(){b.disabled=true;b.textContent="Downloading…";
    save(bookFiles(c)).then(function(){after()},function(){b.disabled=false;b.textContent="Couldn't download – try again"})};box.appendChild(b)}
  return box}

// ---------- Page reader ----------
function PG(){return window.Pager&&Pager.hooks?Pager:null}
if(PG()){var PH=Pager.hooks;
  PH.load.push(function(u){var c=cfg(),ps=[];if(c.il)ps.push(loadWords(u.canon));if(c.xr)ps.push(loadX(u.canon));return Promise.all(ps)});
  PH.text=function(u,chObj,api){if(!cfg().il||!WB[u.canon])return null;return paginateIL(u,chObj,api)};
  PH.verse.push(function(el,u,ch,it){if(!cfg().xr||!XB[u.canon])return;var v=it.v,len=(v._w||[]).length;
    if(it.to!=null&&it.to<len)return;if(!strong(u.canon,ch,v.n))return;el.insertBefore(marker(u.canon,ch,v.n,letterFor(u.canon,ch,v.n)),el.querySelector(".nm"))});
  PH.menu.push(function(u){return h("div",{class:"s2-menu"},h("div",{class:"lbl",text:"Study while reading"}),toolsBody(u.canon,applyPager))})}
function applyPager(){var P=PG()&&Pager.state();if(!P)return;var c=cfg();
  Promise.all(P.units.map(function(u){return Promise.all([c.il?loadWords(u.canon):0,c.xr?loadX(u.canon):0])})).then(function(r){
    if(c.il&&r.some(function(x){return x[0]===false}))A.toast("The "+(isNT(P.units[0].canon)?"Greek":"Hebrew")+" words aren't saved on this phone yet. Connect once to download them.",4200);
    Pager.relayout()})}

// One verse in interlinear form: English words [e0,e1) and original words [w0,w1).
function ilNode(u,ch,v,W,e0,e1,w0,w1,api){var t=v._t,ew=v._w,full=e1>=ew.length&&w1>=W.length;
  var it={v:v,from:e0,to:full?null:e1},el=document.createElement("span");api.tag(el,u,ch,it);el.setAttribute("data-il","");
  if(e1>e0||!ew.length){var en=document.createElement("span");en.className="s2-en";
    if(!e0){var sup=document.createElement("sup");sup.textContent=api.label(u,v);en.appendChild(sup)}
    en.appendChild(document.createTextNode(t.slice(e0?ew[e0][0]:0,e1<ew.length?ew[e1-1][1]:t.length)));
    if(e1>=ew.length){if(cfg().xr&&XB[u.canon]&&strong(u.canon,ch,v.n))en.appendChild(marker(u.canon,ch,v.n,letterFor(u.canon,ch,v.n)));
      if(St().notes[u.canon+"."+ch+"."+v.n])en.appendChild(h("i",{class:"nm",title:"Has a note"}))}
    el.appendChild(en)}
  if(w1>w0)el.appendChild(wordRow(W.slice(w0,w1),u.canon,ch,v.n,openWord(u.canon,ch,v.n),e0>=ew.length&&ew.length?(api.label(u,v)+" cont."):null));
  return el}
// Interlinear verses are blocks stacked one under another, so a page's height is the sum of
// its verses' heights: each piece is measured on its own (fast) and pages are filled by adding.
function paginateIL(u,chObj,api){
  var M=api.prep(),flow=M.flow,H=M.H-0.5,out=[],items=[],nodes=[],acc=0,vs=chObj.verses,ch=chObj.ch,lh=parseFloat(getComputedStyle(flow).lineHeight)||30;
  function hOf(n){flow.appendChild(n);var x=api.flowH();flow.removeChild(n);return x}
  function finish(){out.push({items:items,nodes:nodes});items=[];nodes=[];acc=0}
  function push(n,hh){nodes.push(n);items.push(n._it);acc+=hh}
  var i=0,e0=0,w0=0,guard=0;
  while(i<vs.length&&guard++<20000){var v=vs[i];if(!v.t){i++;continue}
    v._t=v._t||api.fixR(v.t);v._w=v._w||api.words(v._t);
    var W=wordsOf(u.canon,ch,v.n),eL=v._w.length,wL=W.length;
    var all=ilNode(u,ch,v,W,e0,eL,w0,wL,api),ha=hOf(all);
    if(acc+ha<=H){push(all,ha);i++;e0=0;w0=0;continue}
    var room=H-acc;
    // Most original words that still fit (after the rest of the English) in the room left.
    var most=function(minK){var lo=Math.max(1,minK),hi=wL-w0-1,best=0,bn=null,bh=0;
      while(lo<=hi){var mid=(lo+hi)>>1,n=ilNode(u,ch,v,W,e0,eL,w0,w0+mid,api),x=hOf(n);if(x<=room){best=mid;bn=n;bh=x;lo=mid+1}else hi=mid-1}
      return {k:best,n:bn,h:bh}};
    if(items.length){
      if(room>=3*lh&&wL-w0>3){var r=most(3);if(r.n){push(r.n,r.h);finish();e0=eL;w0+=r.k;continue}}
      finish();continue}
    // An empty page and the verse still doesn't fit.
    var eng=ilNode(u,ch,v,W,e0,eL,w0,w0,api),he=hOf(eng);
    if(he<=room){var r2=most(1);if(r2.n){push(r2.n,r2.h);w0+=r2.k}else push(eng,he);finish();e0=eL;if(w0>=wL){i++;e0=0;w0=0}continue}
    // Even the English alone is longer than a page: split it by words.
    var lo=1,hi=eL-e0-1,best=1,bn=null,bh=0;
    while(lo<=hi){var mid=(lo+hi)>>1,n=ilNode(u,ch,v,W,e0,e0+mid,w0,w0,api),x=hOf(n);if(x<=room){best=mid;bn=n;bh=x;lo=mid+1}else hi=mid-1}
    if(!bn){bn=ilNode(u,ch,v,W,e0,e0+best,w0,w0,api);bh=hOf(bn)}
    push(bn,bh);finish();e0+=best}
  if(items.length)finish();
  return out}

// ---------- Study tools sheet (reader toolbar) and the pager menu block ----------
function sw(label,sub,on,fn){var cb=h("input",{type:"checkbox",role:"switch",checked:!!on,class:"s2-swi"});cb.onchange=function(){fn(cb.checked)};
  return h("label",{class:"s2-row"},h("span",{},h("b",{text:label}),h("small",{text:sub})),cb)}
function toolsBody(canon,apply){var c=cfg();
  return h("div",{class:"s2-tools"},
    sw("Original language",(isNT(canon)?"Greek":"Hebrew")+" words under each verse, with transliteration and meaning. Tap a word for its dictionary entry.",c.il,function(on){c.il=on;A.save();apply()}),
    sw("Cross-reference markers","Small letters on verses with many cross-references. Tap one to see them.",c.xr,function(on){c.xr=on;A.save();apply()}),
    packRow(canon))}
function toolsSheet(canon,apply){A.openSheet(h("h3",{text:"Study while reading"}),toolsBody(canon,apply),
  h("p",{class:"note",style:"margin:0",text:"Tap a verse (press and hold in Pages) and choose Study this verse for translations side by side, the original words, cross-references and classic commentaries."}))}

// ---------- Cross-reference sheet ----------
function rangeVerses(o){return A.chapterVerses("BSB",o.b,o.c).then(function(vs){var end=o.ev&&o.ec===o.c?o.ev:o.ev?999:o.v;
  return (vs||[]).filter(function(x){return x.n>=o.v&&x.n<=end})})}
function xrefItem(s){var o=ST.parseRef(s),txt=h("div",{class:"s2-xt",text:"…"}),ctx=h("div",{class:"s2-ctx",hidden:true});
  var cb=h("button",{class:"s2-lk",type:"button","aria-expanded":"false",text:"Read in context"});
  cb.onclick=function(){var open=ctx.hidden;ctx.hidden=!open;txt.hidden=open;cb.setAttribute("aria-expanded",String(open));cb.textContent=open?"Hide context":"Read in context";
    if(open&&!ctx.firstChild){ctx.appendChild(h("div",{class:"note",text:"Loading…"}));
      A.chapterVerses("BSB",o.b,o.c).then(function(vs){ctx.textContent="";var end=o.ev&&o.ec===o.c?o.ev:o.v;
        (vs||[]).filter(function(x){return x.n>=o.v-3&&x.n<=end+3}).forEach(function(x){ctx.appendChild(h("span",{class:"s2-cv"+(x.n>=o.v&&x.n<=end?" on":"")},h("sup",{text:x.n}),fixR(x.t)+" "))});
        ctx.appendChild(h("a",{class:"s2-lk",href:"#/bible/"+o.b+"/"+o.c+"/"+o.v,onclick:function(){A.closeSheet()},text:"Open "+CANON[o.b-1]+" "+o.c+" ›"}))},
        function(){ctx.textContent="";ctx.appendChild(h("div",{class:"note",text:"This chapter isn't saved on this phone."}))})}};
  rangeVerses(o).then(function(vs){txt.textContent=vs.length?vs.slice(0,4).map(function(x){return (vs.length>1?x.n+" ":"")+fixR(x.t)}).join(" ")+(vs.length>4?" …":""):"–"},function(){txt.textContent="Text not saved on this phone."});
  return h("div",{class:"s2-xi"},h("div",{class:"s2-xh"},h("a",{href:"#/bible/"+o.b+"/"+o.c+"/"+o.v,onclick:function(){A.closeSheet()},text:fixR(ST.refLabel(o))}),cb),txt,ctx)}
function xrefList(c,ch,v,first,box){box.appendChild(h("div",{class:"note",text:"Loading…"}));
  return ST.xrefs(c,ch,v).then(function(X){box.textContent="";if(!X.length){box.appendChild(h("div",{class:"note",text:"None listed for this verse."}));return X}
    X.slice(0,first).forEach(function(s){box.appendChild(xrefItem(s))});
    if(X.length>first){var more=h("button",{class:"btn small plain",type:"button",text:"Show all "+X.length});more.onclick=function(){more.remove();X.slice(first).forEach(function(s){box.appendChild(xrefItem(s))})};box.appendChild(more)}
    return X},function(){box.textContent="";box.appendChild(offline("Cross-references",bookFiles(c).slice(2)))})}
function xrefSheet(c,ch,v){var box=h("div",{class:"s2-xl"});
  A.openSheet(h("h3",{text:"Cross-references · "+refOf(c,ch,v)}),box,h("p",{class:"note",style:"margin:0",text:"From OpenBible.info (CC BY), most helpful first. Text: Berean Standard Bible."}));
  xrefList(c,ch,v,8,box)}
function offline(what,files){var box=h("div",{class:"note"},what+" aren't saved on this phone yet. ");
  if(navigator.onLine&&files){var b=h("button",{class:"s2-lk",type:"button",text:"Download"});b.onclick=function(){b.textContent="Downloading…";save(files).then(function(){b.textContent="Saved – reopen to see them"},function(){b.textContent="Couldn't download"})};box.appendChild(b)}
  else box.appendChild(document.createTextNode("Connect once, or download them under More › Study library."));
  return box}

// ---------- Study this verse ----------
A.hooks.verse.push(function(canon,ch,v,code){return h("button",{class:"btn small plain s2-sv",onclick:function(){studySheet(canon,ch,v.n,code)},text:"Study this verse"})});
function pickTrs(canon,code){var c=cfg(),list=(c.trs||[]).slice(),ok=function(x){return A.TRMAP()[x]&&A.trAvail(x,canon)};
  if(!list.length)list=[code||St().settings.tr,"KJV","YLT","BSB","ASV","WEB"];
  var out=[];list.forEach(function(x){if(ok(x)&&out.indexOf(x)<0)out.push(x)});["BSB","KJV","YLT","ASV","WEB"].forEach(function(x){if(out.length<3&&ok(x)&&out.indexOf(x)<0)out.push(x)});return out.slice(0,3)}
function section(key,title,build,openDef){var c=cfg(),open=c.open[key]!=null?!!c.open[key]:!!openDef,body=h("div",{class:"s2-sb"}),built=false;
  var d=h("details",{class:"s2-sec"},h("summary",{},h("span",{text:title}),h("i",{class:"s2-chev","aria-hidden":"true"})),body);if(open){d.open=true;built=true;build(body)}
  d.addEventListener("toggle",function(){c.open[key]=d.open;A.save();if(d.open&&!built){built=true;build(body)}});return d}
function studySheet(c,ch,v,code){
  var ref=refOf(c,ch,v),heb=!isNT(c);
  A.openSheet(h("div",{class:"s2-top"},h("div",{class:"lbl",text:"Study this verse"}),h("h3",{text:ref})),
    section("tr","Translations",function(b){trSection(b,c,ch,v,code)},true),
    section("w",heb?"Hebrew words":"Greek words",function(b){wordSection(b,c,ch,v)},true),
    section("x","Cross-references",function(b){var box=h("div",{class:"s2-xl"});b.appendChild(box);xrefList(c,ch,v,5,box).then(function(X){if(X&&X.length>5)b.appendChild(h("a",{class:"s2-lk",href:"#/xref/"+c+"/"+ch+"/"+v,onclick:function(){A.closeSheet()},text:"All "+X.length+" on one page ›"}))})},true),
    section("c","Classic commentaries",function(b){commSection(b,c,ch,v)},false),
    h("p",{class:"note s2-credit",text:"Greek and Hebrew: STEPBible.org / Tyndale House (CC BY 4.0). Cross-references: OpenBible.info (CC BY). Commentaries are in the public domain."}))}
function trSection(b,c,ch,v,code){var trs=pickTrs(c,code),grid=h("div",{class:"s2-trs"});b.textContent="";b.appendChild(grid);
  trs.forEach(function(x){var t=h("div",{class:"s2-trt",text:"…"});grid.appendChild(h("div",{class:"s2-tr"},h("b",{text:(A.TRMAP()[x]||{}).short||x}),t));
    A.chapterVerses(x,c,ch).then(function(vs){var f=(vs||[]).filter(function(y){return y.n===v})[0];t.textContent=f&&f.t?fixR(f.t):"Not in this translation."},function(){t.textContent="Not saved on this phone."})});
  var pick=h("button",{class:"s2-lk",type:"button",text:"Choose translations"});b.appendChild(pick);
  pick.onclick=function(){pick.remove();var box=h("div",{class:"s2-pick"}),sel=trs.slice();
    A.translations().forEach(function(t){if(!A.trAvail(t.code,c))return;var on=sel.indexOf(t.code)>=0;
      var bt=h("button",{type:"button",class:"chip"+(on?" on":""),"aria-pressed":String(on),text:t.short});
      bt.onclick=function(){var i=sel.indexOf(t.code);if(i>=0){if(sel.length<=1)return;sel.splice(i,1)}else{if(sel.length>=3){A.toast("Up to three at a time.");return}sel.push(t.code)}
        cfg().trs=sel.slice();A.save();trSection(b,c,ch,v,code)};box.appendChild(bt)});
    b.appendChild(h("div",{class:"note",style:"margin-top:6px",text:"Pick up to three."}));b.appendChild(box)}}
function wordSection(b,c,ch,v){b.appendChild(h("div",{class:"note",text:"Loading…"}));var lex=h("div",{class:"s2-lex",hidden:true}),cur=null;
  ST.words(c,ch,v).then(function(W){b.textContent="";if(!W.length){b.appendChild(h("div",{class:"note",text:"No words listed for this verse."}));return}
    b.appendChild(wordRow(W,c,ch,v,function(w,btn){if(cur)cur.classList.remove("on");if(cur===btn){cur=null;lex.hidden=true;return}cur=btn;btn.classList.add("on");showLex(lex,w,c,ch,v)}));
    b.appendChild(h("div",{class:"note",style:"margin-top:6px",text:"Tap a word for its meaning."}));b.appendChild(lex)},
    function(){b.textContent="";b.appendChild(offline("The "+(isNT(c)?"Greek":"Hebrew")+" words",bookFiles(c)))})}
function showLex(box,w,c,ch,v){box.hidden=false;box.textContent="";box.appendChild(h("div",{class:"note",text:"Loading…"}));var heb=!isNT(c);
  ST.lexFor(w[2]).then(function(L){box.textContent="";
    add(box,h("div",{class:"s2-lh"},h("span",{class:"s2-lw",lang:heb?"hbo":"grc",dir:heb?"rtl":"ltr",text:L&&L.w||clean(w[0],heb)}),h("span",{class:"s2-lt",text:L&&L.t||w[1]}),h("span",{class:"pill",text:w[2]})),
      h("div",{class:"s2-lm",text:"Here: “"+gloss(w[3])+"”"+(w[4]?" · "+ST.parseMorph(w[4],!heb):"")}),
      L&&L.d?h("div",{class:"s2-ld",text:L.d}):null,L&&L.l?h("div",{class:"s2-ll",text:L.l.length>420?L.l.slice(0,417)+"…":L.l}):null,
      h("a",{class:"s2-lk",href:"#/word/"+w[2]+"?b="+c+"&c="+ch+"&v="+v,onclick:function(){A.closeSheet()},text:"Full entry and where else it appears ›"}))},
    function(){box.textContent="";box.appendChild(offline("The lexicon",bookFiles(c).slice(1,2)))})}
function commSection(b,c,ch,v){b.appendChild(h("div",{class:"note",text:"Loading…"}));
  ST.manifest().then(function(M){b.textContent="";var list=M.commentaries.filter(function(x){return x.coverage.indexOf(c)>=0});
    if(!list.length){b.appendChild(h("div",{class:"note",text:"No classic commentary covers this book."}));return}
    list.forEach(function(m){var file="commentary/"+m.code+"/"+c+".json",st=h("span",{class:"s2-cst"}),body=h("div",{class:"s2-cb"}),built=false;
      var d=h("details",{class:"s2-cm"},h("summary",{},h("span",{},h("b",{text:m.author}),h("small",{text:fixR(m.years||"")})),st),body);
      have([file]).then(function(ok){st.textContent=ok?"Saved":navigator.onLine?fmtMB(m.sizes&&m.sizes[c]):"Not saved";if(!ok&&!navigator.onLine)d.classList.add("off")});
      d.addEventListener("toggle",function(){if(!d.open||built)return;built=true;body.appendChild(h("div",{class:"note",text:"Loading…"}));
        ST.commEntries(m.code,c,ch,v).then(function(E){body.textContent="";if(!E.length){body.appendChild(h("div",{class:"note",text:"Nothing in this commentary on "+refOf(c,ch,v)+"."}));return}
          var e=E[0];body.appendChild(h("div",{class:"s2-ck",text:ST.keyLabel(e.k)}));
          body.appendChild(h("div",{class:"s2-cx",html:A.safeHTML(fixR(e.html))}));
          body.appendChild(h("a",{class:"s2-lk",href:"#/comm/"+m.code+"/"+c+"/"+ch+"/"+v,onclick:function(){A.closeSheet()},text:"Read it in full ›"}));st.textContent="Saved"},
          function(){body.textContent="";body.appendChild(offline("This commentary",null))})});
      b.appendChild(d)})},function(){b.textContent="";b.appendChild(offline("Commentaries",null))})}
function fmtMB(n){if(!n)return "";return n>=1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}

window.Study2={studySheet:studySheet,xrefSheet:xrefSheet,toolsSheet:toolsSheet,settings:cfg};
})();
