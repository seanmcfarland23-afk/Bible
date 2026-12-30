/* Bible reading – personal offline reading app. All personal data stays in this browser (localStorage). */
(function(){
"use strict";

// ---------- Constants ----------
var CANON=["Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth","1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther","Job","Psalms","Proverbs","Ecclesiastes","Song of Solomon","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi","Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians","2 Corinthians","Galatians","Ephesians","Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon","Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"];
var CHAPTERS=[50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];
var TZ="America/Los_Angeles";
var ACCENT={mountain:"#6f8fd0",sea:"#4fa3c7",road:"#c98aa0",light:"#e6cf7a",flame:"#e28a34",scroll:"#b9a27c",city:"#8a92d6",desert:"#d39a6a",garden:"#5fb59a",throne:"#aa84d2"};
var HL=["gold","blue","green","rose","violet"];
var HLC={gold:"#c9a24a",blue:"#6e96e6",green:"#5fb59a",rose:"#d67896",violet:"#aa84d2"};
var BIBLE_CACHE="bible-text-v1", COMM_CACHE="commentary-v1";
var KEY="bibleapp.v1";

// ---------- Small helpers ----------
function $(s,r){return (r||document).querySelector(s)}
// Number ranges (Matthew 1–2, 3:1–12) are shown with a plain hyphen: Arial draws the
// en dash so wide it reads as an em dash on the phone. Prose dashes are left alone.
var RANGE=/(\d)[\u2013\u2014](?=\d)/g;
function fixRanges(root){if(!root)return;
  if(root.nodeType===3){if(RANGE.test(root.data)){RANGE.lastIndex=0;root.data=root.data.replace(RANGE,"$1-")}RANGE.lastIndex=0;return}
  var tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),n;while((n=tw.nextNode()))fixRanges(n)}
if(window.MutationObserver)new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==="characterData")fixRanges(m.target);else m.addedNodes.forEach(fixRanges)})})
  .observe(document.documentElement,{childList:true,subtree:true,characterData:true});
function h(tag,attrs){var el=document.createElement(tag),i,k;attrs=attrs||{};
  for(k in attrs){var v=attrs[k];if(v==null||v===false)continue;
    if(k==="class")el.className=v;else if(k==="text")el.textContent=v;else if(k==="html")el.innerHTML=v;
    else if(k.slice(0,2)==="on")el.addEventListener(k.slice(2),v);else if(k==="style")el.setAttribute("style",v);else el.setAttribute(k,v===true?"":v)}
  for(i=2;i<arguments.length;i++)add(el,arguments[i]);return el}
function add(el,c){if(arguments.length>2){for(var a=1;a<arguments.length;a++)add(el,arguments[a]);return}if(c==null||c===false)return;if(Array.isArray(c)){c.forEach(function(x){add(el,x)});return}el.appendChild(typeof c==="object"?c:document.createTextNode(String(c)))}
function laDate(d){return new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit"}).format(d||new Date())}
function addDays(ymd,n){var p=ymd.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2]+n)).toISOString().slice(0,10)}
function nice(ymd){if(!ymd)return "";var p=ymd.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2])).toLocaleDateString("en-US",{timeZone:"UTC",month:"long",day:"numeric",year:"numeric"})}
function short(ymd){if(!ymd)return "";var p=ymd.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2])).toLocaleDateString("en-US",{timeZone:"UTC",month:"short",day:"numeric"})}
function fmt(n){return Number(n).toLocaleString("en-US")}
function toast(msg,ms){var t=h("div",{class:"toast",role:"status",text:msg});document.body.appendChild(t);setTimeout(function(){t.remove()},ms||2600)}
function icon(name){var P={
  today:'<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3.5"/>',
  bible:'<path d="M4 5.5C6.5 4 9.5 4 12 5.5v14c-2.5-1.5-5.5-1.5-8 0z"/><path d="M20 5.5C17.5 4 14.5 4 12 5.5v14c2.5-1.5 5.5-1.5 8 0z"/>',
  notes:'<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8 12h8M8 16h6"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  more:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  play:'<path d="M7 5l12 7-12 7z"/>',
  speaker:'<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11"/>',
  cols:'<rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/>',
  left:'<path d="M15 5l-7 7 7 7"/>',right:'<path d="M9 5l7 7-7 7"/>'};
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(P[name]||"")+'</svg>'}

// Very small sanitizer for commentary HTML published by the daily task.
function safeHTML(src){
  var doc=new DOMParser().parseFromString("<div>"+(src||"")+"</div>","text/html"),root=doc.body.firstChild;
  var OK={P:1,I:1,EM:1,B:1,STRONG:1,A:1,BR:1,SPAN:1,UL:1,OL:1,LI:1,BLOCKQUOTE:1,SMALL:1,SUP:1};
  (function walk(n){Array.prototype.slice.call(n.childNodes).forEach(function(c){
    if(c.nodeType===1){
      if(/^(SCRIPT|STYLE|IFRAME|OBJECT|TEMPLATE)$/.test(c.tagName)){n.removeChild(c);return}
      if(!OK[c.tagName]){var t=doc.createTextNode(c.textContent);n.replaceChild(t,c);return}
      Array.prototype.slice.call(c.attributes).forEach(function(a){
        var keep=(c.tagName==="A"&&a.name==="href"&&/^(#\/|https:\/\/)/.test(a.value))||(a.name==="lang")||(a.name==="class"&&/^(gk|hb|tr)$/.test(a.value));
        if(!keep)c.removeAttribute(a.name)});
      if(c.tagName==="A"&&/^https:/.test(c.getAttribute("href")||"")){c.setAttribute("target","_blank");c.setAttribute("rel","noopener")}
      walk(c)}else if(c.nodeType!==3)n.removeChild(c)})})(root);
  return root.innerHTML}

// ---------- Store ----------
var S=load();
function blank(){return {v:1,progress:null,hl:{},notes:{},rnotes:{},journal:{},rnoteAt:{},settings:{tr:"BSB",cmp:[],fs:18,rate:1,voice:"",layout:"auto",lines:false},lastBackup:null,created:new Date().toISOString()}}
function load(){try{var x=JSON.parse(localStorage.getItem(KEY));if(x&&x.v===1){var b=blank();for(var k in b)if(x[k]==null)x[k]=b[k];for(k in b.settings)if(x.settings[k]==null)x.settings[k]=b.settings[k];return x}}catch(e){}return blank()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast("Could not save – storage is full or blocked.",4000)}}

// ---------- Plan ----------
var PLAN=null,TRS=[],TRMAP={};
// Extension points for feature modules (pager.js, appearance.js, extras.js, ...):
// routes[name](parts,query,appEl) renders #/name/...; more/today: functions returning an
// element (or null) added to those pages; verse(canon,ch,v,code): buttons for the verse sheet.
var HOOKS={routes:{},more:[],today:[],verse:[],reader:[]};
function bookNoOfPlanBook(bi){return CANON.indexOf(PLAN.books[bi].name)+1}
function chaptersOf(s){var m=s.ref.match(/ (\d+)(?:–(\d+))?$/);if(!m)return [1,1];return [Number(m[1]),Number(m[2]||m[1])]}
function derive(idx){
  var Sx=PLAN.sections,B=PLAN.books,total=Sx.length,words=0,i;
  idx=Math.max(0,Math.min(total,idx|0));
  for(i=0;i<idx;i++)words+=Sx[i].w;
  var nt=0,ot=0;B.forEach(function(b){if(idx>=b.first+b.n){if(b.tst==="NT")nt++;else ot++}});
  var stats={wordsRead:words,totalWords:PLAN.totalWords,pctWords:Math.round(words/PLAN.totalWords*1000)/10,booksDone:nt+ot,ntDone:nt,otDone:ot,sectionsDone:idx,totalSections:total,sectionsLeft:total-idx,projectedFinish:addDays(laDate(),Math.max(0,total-idx-1))};
  return {stats:stats,cur:idx<total?reading(idx):null}}
function reading(idx){var s=PLAN.sections[idx],b=PLAN.books[s.b],ch=chaptersOf(s);
  return {idx:idx,book:b.name,bookNo:s.b+1,canon:CANON.indexOf(b.name)+1,testament:b.tst,ref:s.ref,title:s.t,words:s.w,minutes:Math.max(2,Math.round(s.w/200)),esvUrl:s.u,
    sectionNo:s.k,sectionCount:b.n,bookStart:s.k===1,bookEnd:s.k===b.n,motif:b.motif,tagline:b.tag,ch1:ch[0],ch2:ch[1],
    prevRef:idx>0?PLAN.sections[idx-1].ref:null,nextRef:idx+1<PLAN.sections.length?PLAN.sections[idx+1].ref:null,nextBook:s.b+1<PLAN.books.length?PLAN.books[s.b+1].name:null}}
function readingFor(canon,ch){var bi=PLAN.books.findIndex(function(b){return b.name===CANON[canon-1]});if(bi<0)return null;var b=PLAN.books[bi];
  for(var i=b.first;i<b.first+b.n;i++){var c=chaptersOf(PLAN.sections[i]);if(ch>=c[0]&&ch<=c[1])return i}return null}
function liveStreak(p){if(!p||!p.lastDate)return 0;var t=laDate();return (p.lastDate===t||p.lastDate===addDays(t,-1))?(p.streak||0):0}

// ---------- Bible text ----------
var bookMem={};
function trAvail(code,canon){var t=TRMAP[code];if(!t)return false;return t.books==="all"||(t.books==="ot"&&canon<=39)||(t.books==="nt"&&canon>=40)}
function getBook(code,canon){var k=code+"/"+canon;if(bookMem[k])return bookMem[k];
  var url="data/bible/"+code+"/"+canon+".json";
  var p=fetchCached(BIBLE_CACHE,url).then(function(r){return r.json()});
  bookMem[k]=p;p.catch(function(){delete bookMem[k]});return p}
function fetchCached(cacheName,url){
  if(!window.caches)return fetch(url).then(ok);
  return caches.open(cacheName).then(function(c){return c.match(url).then(function(hit){if(hit)return hit;
    return fetch(url).then(ok).then(function(r){c.put(url,r.clone()).catch(function(){});return r})})})}
function ok(r){if(!r.ok)throw new Error("HTTP "+r.status);return r}

// Versification differences: [[sourceChapter, fromVerse, toVerse, firstEnglishVerse]]
function remap(code,canon,ch){
  if(code==="JPS"){if(canon===29&&ch===2)return [[2,1,27,1],[3,1,5,28]];if(canon===29&&ch===3)return [[4,1,21,1]];if(canon===39&&ch===4)return [[3,19,24,1]];if(canon===39&&ch===3)return [[3,1,18,1]]}
  if(code==="DRA"&&canon===19){
    if(ch<=8||ch>=148)return null;if(ch===9)return [[9,1,21,1]];if(ch===10)return [[9,22,39,1]];
    if(ch>=11&&ch<=113)return [[ch-1,1,999,1]];if(ch===114)return [[113,1,8,1]];if(ch===115)return [[113,9,26,1]];
    if(ch===116)return [[114,1,9,1],[115,1,10,10]];if(ch>=117&&ch<=146)return [[ch-1,1,999,1]];if(ch===147)return [[146,1,11,1],[147,1,9,12]]}
  return null}
// Returns [{n, t, label}] in English numbering where a map is known; label carries the source's own reference when it differs.
function chapterVerses(code,canon,ch){
  if(!trAvail(code,canon))return Promise.resolve(null);
  return getBook(code,canon).then(function(B){
    var m=remap(code,canon,ch),out=[];
    if(!m){(B[ch-1]||[]).forEach(function(t,i){out.push({n:i+1,t:tidy(t)})});return out}
    m.forEach(function(seg){var src=B[seg[0]-1]||[];for(var v=seg[1];v<=Math.min(seg[2],src.length);v++){out.push({n:seg[3]+v-seg[1],t:tidy(src[v-1]),label:seg[0]+":"+v})}});
    return out})}
// Older texts (YLT, Darby, ...) use "--" for a dash; show the en dash instead.
function tidy(t){return t&&t.indexOf("--")>=0?t.replace(/\s*--+\s*/g," \u2013 "):t}

// ---------- Commentary data ----------
var COMM_INDEX=null,COMM_AT=0;
function loadCommIndex(force){
  var url="data/commentary/index.json";
  var net=fetch(url,{cache:"no-store"}).then(ok).then(function(r){var c=r.clone();COMM_AT=Date.now();if(window.caches)caches.open(COMM_CACHE).then(function(x){x.put(url,c)});return r.json()});
  var cached=window.caches?caches.open(COMM_CACHE).then(function(c){return c.match(url)}).then(function(r){return r?r.json():null}):Promise.resolve(null);
  return net.catch(function(){return cached}).then(function(ix){COMM_INDEX=ix||COMM_INDEX||{readings:{}};prefetchComm();return COMM_INDEX})}
function getComm(idx){var url="data/commentary/"+idx+".json";
  var entry=COMM_INDEX&&COMM_INDEX.readings&&COMM_INDEX.readings[idx];
  if(!window.caches)return fetch(url).then(ok).then(function(r){return r.json()});
  return caches.open(COMM_CACHE).then(function(c){return c.match(url).then(function(hit){
    var stale=hit&&entry&&entry.updated&&hit.headers.get("x-updated")!==entry.updated;
    if(hit&&!stale)return hit.json();
    // An index fetched in the last 10 minutes lists every published reading; skip a request that can only 404.
    if(!hit&&!entry&&COMM_INDEX&&Date.now()-COMM_AT<6e5)return Promise.reject(new Error("No commentary for this reading"));
    return fetch(url,{cache:"no-store"}).then(ok).then(function(r){return r.text()}).then(function(txt){
      c.put(url,new Response(txt,{headers:{"content-type":"application/json","x-updated":entry&&entry.updated||""}}));return JSON.parse(txt)})
      .catch(function(e){if(hit)return hit.json();throw e})})})}
function prefetchComm(){if(!COMM_INDEX||!navigator.onLine)return;Object.keys(COMM_INDEX.readings||{}).forEach(function(i){getComm(i).catch(function(){})})}

// ---------- Router ----------
var app=null,route="";
function go(hash){if(location.hash===hash)render();else location.hash=hash}
window.addEventListener("hashchange",render);
function render(){
  if(!PLAN)return;
  var hsh=location.hash||"#/today";
  if(/^#setup=/.test(hsh)){renderSetup(hsh.slice(7));return}
  var parts=hsh.replace(/^#\/?/,"").split("?")[0].split("/"),q=new URLSearchParams(hsh.split("?")[1]||"");
  route=parts[0]||"today";renderedDay=laDate();
  closeSheet();app.textContent="";app.scrollTop=0;window.scrollTo(0,0);
  document.querySelectorAll("nav.tabs a").forEach(function(a){a.classList.toggle("on",a.dataset.tab===({read:"bible",bible:"bible",c:"today",past:"today",notes:"notes",journal:"notes",word:"bible",comm:"bible",xref:"bible"}[route]||route))});
  if(route==="today")return renderToday();
  if(route==="read")return renderReader({reading:Number(parts[1])});
  if(route==="bible"&&!parts[1]&&S.settings.bibleMode==="pages"&&HOOKS.routes.pages){var lb=readerState.canon&&readerState.reading==null?[readerState.canon,readerState.ch]:(S.settings.lastBible||[S.progress?reading(Math.min(S.progress.idx,515)).canon:40,1]);
    history.replaceState(null,"","#/pages/b/"+lb[0]+"/"+lb[1]);return HOOKS.routes.pages(["pages","b",String(lb[0]),String(lb[1])],q,app)}
  if(route==="bible")return renderReader({canon:Number(parts[1])||null,ch:Number(parts[2])||null,v:Number(parts[3])||null});
  if(route==="c")return renderCommentaryPage(Number(parts[1]));
  if(route==="past")return renderPast();
  if((route==="notes"||route==="journal")&&HOOKS.routes[route])return HOOKS.routes[route](parts,q,app);
  if(route==="notes")return parts[1]!=null&&parts[1]!==""?renderReadingNotes(Number(parts[1])):renderNotes();
  if(route==="journal")return renderJournal();
  if(route==="search")return renderSearch(q.get("q")||"",q.get("tr")||"");
  if(route==="more")return renderMore();
  if(route==="word"||route==="comm"||route==="xref")return window.Study?window.Study.render(route,parts,app):renderStudyMissing();
  if(HOOKS.routes[route])return HOOKS.routes[route](parts,q,app);
  renderToday()}
// The Home Screen app is often resumed the next morning without reloading. Today and the
// Journey depend on the date (done today, get ahead, streak), so redraw them on a new day.
var renderedDay=null;
function dayCheck(){if(document.hidden||!PLAN||!renderedDay||laDate()===renderedDay)return;
  if((route==="today"||route==="journey")&&!sheetEls){var a=document.activeElement;if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))return;render()}}
document.addEventListener("visibilitychange",dayCheck);window.addEventListener("pageshow",dayCheck);window.addEventListener("focus",dayCheck);
function renderStudyMissing(){add(app,h("div",{class:"card"},h("h2",{text:"Study tools are on the way"}),h("p",{class:"note",text:"Greek and Hebrew words, cross-references and the classic commentaries arrive in the next version of the app. The link you followed will work then."}),h("a",{class:"btn ghost",href:"#/today",text:"Back to Today"})))}

// ---------- Today ----------
function hero(cur,eyebrow){
  var cv=h("canvas",{"aria-hidden":"true"});
  var el=h("header",{class:"hero"},cv,h("div",{class:"scrim"}),h("div",{class:"txt"},h("div",{class:"eyebrow",text:eyebrow}),h("h1",{text:cur?cur.book:"The whole Bible, read"}),h("div",{class:"tag",text:cur?cur.tagline:"Genesis to Revelation, one book at a time"})));
  setTimeout(function(){window.Scene&&Scene.attach(cv,cur?cur.motif:"throne",cur?{book:cur.book,bookNo:cur.bookNo}:{book:"Revelation"})},0);return el}

function renderToday(){
  if(!S.progress){renderSetup("");return}
  var p=S.progress,d=derive(p.idx),c=d.cur,st=d.stats,today=laDate();
  document.documentElement.style.setProperty("--accent",c?ACCENT[c.motif]:"#c9a24a");
  // js/today2.js draws the refreshed Today; this function stays as the fallback.
  if(HOOKS.todayView){try{HOOKS.todayView(app,p,c,st);return}catch(e){console.error(e);app.textContent=""}}
  add(app,hero(c,c?(c.testament==="NT"?"New Testament":"Old Testament")+" · Book "+c.bookNo+" of 66":"All 66 books"));
  var lastLog=p.log&&p.log.length?p.log[p.log.length-1]:null;
  var doneToday=lastLog&&lastLog.date===today;
  var todayDone=(p.log||[]).filter(function(l){return l.date===today});
  // Once today's reading is marked, the card below offers tomorrow's as a way to get ahead.
  // The "done" note can be dismissed; the reading stays under Past readings.
  if(doneToday&&S.settings.doneHidden!==lastLog.at){var dr=reading(lastLog.idx),doneCard;
    doneCard=h("div",{class:"card done",style:"border-left:5px solid var(--ok)"},
      h("button",{class:"dismiss","aria-label":"Dismiss",title:"Dismiss",onclick:function(){S.settings.doneHidden=lastLog.at;save();doneCard.remove()},text:"✕"}),
      h("div",{class:"note ok",text:todayDone.length>1?"Done today: "+todayDone.map(function(l){return reading(l.idx).ref}).join(", ")+". You're "+(todayDone.length-1)+" reading"+(todayDone.length>2?"s":"")+" ahead.":"Today's reading is done: "+dr.ref+"."}),
      h("div",{class:"row"},h("button",{class:"btn small plain",onclick:undo,text:"Undo"}),h("a",{class:"btn small plain",href:"#/c/"+lastLog.idx,text:"Its commentary"})));
    add(app,doneCard)}
  if(!c){add(app,h("div",{class:"card reading"},h("h2",{text:"You have read the entire Bible"}),h("p",{class:"sub",text:"Every one of the 516 readings is complete."})));add(app,gauges(st,null,p));return}
  add(app,h("section",{class:"card reading"+(doneToday?" ahead":""),"aria-label":doneToday?"Get ahead: tomorrow's reading":"Today's reading"},
    doneToday?h("div",{class:"ahead-tag",text:todayDone.length>1?"Get ahead · next reading":"Get ahead · tomorrow's reading"}):null,
    h("div",{class:"sub",text:"Reading "+c.sectionNo+" of "+c.sectionCount+" in "+c.book+(c.bookStart?" · a new book begins":"")}),
    h("h2",{text:c.ref}),h("div",{class:"title",text:c.title}),
    h("div",{class:"sub num",text:"About "+fmt(c.words)+" words · roughly "+c.minutes+" minutes"}),
    h("div",{class:"row"},h("a",{class:"btn gold",href:(S.settings.readMode!=="scroll"&&HOOKS.routes.pages?"#/pages/":"#/read/")+c.idx,html:icon("bible").replace('<svg','<svg style="width:20px;height:20px;stroke:#1a1405;fill:none;stroke-width:1.8"')+" Read"}),
      h("button",{class:"btn ghost",onclick:function(){listenChoice(c.idx)},text:"Listen"}),
      h("a",{class:"btn plain",href:c.esvUrl,target:"_blank",rel:"noopener",text:"ESV"})),
    h("div",{class:"row"},h("button",{class:"btn gold",onclick:markComplete,text:doneToday?"Mark complete early":"Mark complete"}),h("a",{class:"btn small plain",href:"#/notes/"+c.idx,text:"Notes for this reading"}))));
  var commBox=h("div",{id:"todayComm"}),shut=!!S.settings.commShut;commBox.hidden=shut;
  var tog=h("button",{class:"collapser","aria-expanded":String(!shut),"aria-controls":"todayComm"},h("span",{text:doneToday?(todayDone.length>1?"Next reading's commentary":"Tomorrow's commentary"):"Today's commentary"}),h("span",{class:"chev","aria-hidden":"true",text:"▾"}));
  tog.onclick=function(){shut=!shut;commBox.hidden=shut;tog.setAttribute("aria-expanded",String(!shut));S.settings.commShut=shut;save();if(shut)tog.scrollIntoView({block:"nearest"})};
  add(app,tog);add(app,commBox);
  showCommentary(commBox,c.idx,true);
  add(app,gauges(st,c,p));
  var past=(p.log||[]).slice(-5).reverse();
  if(past.length){add(app,h("section",{class:"card"},h("h3",{text:"Past readings"}),h("div",{class:"list"},past.map(function(l){var r=reading(l.idx);return h("a",{href:"#/c/"+l.idx},h("span",{},r.ref,h("div",{class:"m",text:r.title})),h("span",{class:"r",text:short(l.date)}))})),
    h("a",{href:"#/past",class:"note",text:"All past readings"})))}
  HOOKS.today.forEach(function(f){try{add(app,f(p,c))}catch(e){console.error(e)}});
  backupNudge()}

function showCommentary(box,idx,isToday){
  box.textContent="";
  var r=reading(idx);
  var load=COMM_INDEX?Promise.resolve(COMM_INDEX):loadCommIndex();
  box.appendChild(h("div",{class:"skel page-skel",role:"status","aria-label":"Loading commentary",html:"<i></i><i></i><i></i><i class=s></i><b></b><i></i><i></i><i class=s></i>"}));
  load.then(function(){return getComm(idx)}).then(function(C){box.textContent="";box.appendChild(commentaryView(C,r))}).catch(function(){
    box.textContent="";
    box.appendChild(h("div",{class:"card"},h("h3",{text:"Commentary"}),h("p",{class:"note",text:navigator.onLine?
      (isToday?"Commentary for this reading isn't published yet. New commentary is added each morning; check back later.":"No commentary was published for this reading."):
      "You're offline and this commentary hasn't been saved on this phone yet. Open the app once while online and it will be kept for offline use."})))})}

function commentaryView(C,r){
  var page=h("article",{class:"page",style:"--accent:"+(ACCENT[r.motif]||"#c9a24a")});
  var bar=h("div",{class:"row",style:"margin:-4px 0 10px"},h("button",{class:"btn small plain",style:"background:var(--navy)",onclick:function(){listenCommentary(page,r)},html:'<svg viewBox="0 0 24 24" style="width:18px;height:18px;stroke:#f0d996;fill:none;stroke-width:1.8">'+icon("speaker").replace(/<\/?svg[^>]*>/g,"")+"</svg> Listen to commentary"}));
  page.appendChild(bar);
  if(C.finished_book)page.appendChild(h("p",{class:"q",text:"You finished "+C.finished_book+"."}));
  if(C.greeting)page.appendChild(h("p",{class:"hook",text:C.greeting}));
  if(C.hook)page.appendChild(h("div",{class:"hook",html:safeHTML(C.hook)}));
  (C.sections||[]).forEach(function(s){page.appendChild(h("h3",{text:s.h}));page.appendChild(h("div",{html:safeHTML(s.html)}))});
  if(C.carry){page.appendChild(h("h3",{text:"Carry this today"}));
    if(C.carry.quote)page.appendChild(h("div",{class:"pull"},"“"+C.carry.quote.replace(/^[“"]|[”"]$/g,"")+"”",h("small",{text:C.carry.ref+" (ESV)"})));
    if(C.carry.question){page.appendChild(h("p",{class:"q",text:C.carry.question}));page.appendChild(journalBox(r.idx,C.carry.question,C.carry))}}
  if(C.book_end)page.appendChild(h("p",{class:"note",style:"color:#5b6478",text:C.book_end}));
  (C.doorways||[]).forEach(function(dw){page.appendChild(h("div",{class:"doorway"},h("h3",{text:"Another doorway · "+short(dw.date)}),h("div",{html:safeHTML(dw.html)})))});
  page.appendChild(h("p",{class:"note",style:"color:#5b6478;font-size:12px",text:"Commentary refers to the ESV. "+(C.date?"Published "+nice(C.date)+".":"")}));
  page.addEventListener("click",function(e){var a=e.target.closest("a");if(a&&/^#\//.test(a.getAttribute("href")||"")){stopSpeech()}});
  return page}

function journalBox(idx,question,carry){
  if(HOOKS.journalBox)try{return HOOKS.journalBox(idx,question,carry)}catch(e){console.error(e)}
  var cur=S.journal[idx]||{};
  var ta=h("textarea",{placeholder:"Your answer – kept only on this phone","aria-label":"Journal entry"});ta.value=cur.a||"";
  var stat=h("span",{class:"note",style:"color:#5b6478"});
  var t=null;ta.addEventListener("input",function(){clearTimeout(t);t=setTimeout(function(){saveJournal(idx,question,ta.value);stat.textContent="Saved"},500)});
  ta.addEventListener("blur",function(){saveJournal(idx,question,ta.value)});
  ta.style.background="#fffdf6";ta.style.color="#1d2433";ta.style.borderColor="#d8cba6";
  return h("div",{style:"margin-bottom:14px"},ta,stat)}
function saveJournal(idx,q,a){a=(a||"").trim();if(!a){delete S.journal[idx]}else{var e=S.journal[idx]||{date:laDate()};e.q=q;e.a=a;e.edited=new Date().toISOString();S.journal[idx]=e}save()}

function gauges(st,c,p){
  var g=h("section",{class:"gauges","aria-label":"Progress"});
  var wtx=[h("div",{class:"lbl",text:"Whole Bible by word count"}),h("div",{class:"big num",text:st.pctWords.toFixed(1)+"%"}),
    window.Art?null:h("div",{class:"bar"},h("i",{style:"width:"+Math.max(st.wordsRead?1.5:0,st.pctWords)+"%"})),h("div",{class:"det num",text:fmt(st.wordsRead)+" of about "+fmt(st.totalWords)+" words · "+st.sectionsDone+" of "+st.totalSections+" readings"})];
  g.appendChild(window.Art?h("div",{class:"g whole"},h("div",{class:"ring",html:Art.ring(st.pctWords,st.pctWords.toFixed(1)+" percent of the Bible read")}),h("div",{class:"wtxt"},wtx)):h("div",{class:"g"},wtx));
  var sqNT=h("div",{class:"sq"}),sqOT=h("div",{class:"sq"});
  PLAN.books.forEach(function(b,i){var done=st.sectionsDone>=b.first+b.n,isC=c&&c.bookNo===i+1;(b.tst==="NT"?sqNT:sqOT).appendChild(h("i",{class:done?"d":isC?"c":"",title:b.name}))});
  g.appendChild(h("div",{class:"g"},h("div",{class:"lbl",text:"Books completed"}),h("div",{class:"big num"},String(st.booksDone),h("small",{text:"of 66"})),
    h("div",{class:"det",text:"NT "+st.ntDone+"/27"}),sqNT,h("div",{class:"det",text:"OT "+st.otDone+"/39"}),sqOT));
  if(c){var segs=h("div",{class:"segs"});for(var k=1;k<=c.sectionCount;k++)segs.appendChild(h("i",{class:k<c.sectionNo?"d":k===c.sectionNo?"c":""}));
    g.appendChild(h("div",{class:"g"},h("div",{class:"lbl",text:"Current book"}),h("div",{class:"big",style:"font-size:22px",text:c.book+": reading "+c.sectionNo+" of "+c.sectionCount}),segs,h("div",{class:"det",text:c.bookEnd?"This reading finishes "+c.book+(c.nextBook?". Next: "+c.nextBook:""):"Up next: "+(c.nextRef||"")})))}
  var s=liveStreak(p),dots=h("div",{class:"dots"});for(var j=0;j<7;j++)dots.appendChild(h("i",{class:j<Math.min(7,s)?"d":""}));
  g.appendChild(h("div",{class:"g"},h("div",{class:"lbl",text:"Reading streak"}),h("div",{class:"big num",text:s?s+" day streak":"Start your streak today"}),dots,
    h("div",{class:"det",text:(p.best?"Best: "+p.best+(p.best===1?" day":" days")+" · ":"")+(c?"On pace to finish "+nice(st.projectedFinish):"Finished")})));
  return g}

function markComplete(){
  var p=S.progress,d=derive(p.idx);if(!d.cur)return;
  var today=laDate(),streak=p.lastDate===today?(p.streak||1):p.lastDate===addDays(today,-1)?(p.streak||0)+1:1;
  p.undo={idx:p.idx,streak:p.streak,best:p.best,lastDate:p.lastDate};
  p.log=p.log||[];p.log.push({idx:p.idx,date:today,at:new Date().toISOString()});
  p.idx+=1;p.streak=streak;p.best=Math.max(p.best||0,streak);p.lastDate=today;save();
  toast(d.cur.ref+" marked complete."+(d.cur.bookEnd?" You finished "+d.cur.book+"!":""));render()}
function undo(){var p=S.progress;if(!p.undo){var l=p.log&&p.log[p.log.length-1];if(!l)return;p.undo={idx:l.idx,streak:Math.max(0,(p.streak||1)-1),best:p.best,lastDate:p.log.length>1?p.log[p.log.length-2].date:null}}
  var u=p.undo;p.log.pop();p.idx=u.idx;p.streak=u.streak;p.best=u.best;p.lastDate=u.lastDate;delete p.undo;save();toast("Undone.");render()}

function backupNudge(){
  var n=Object.keys(S.notes).length+Object.keys(S.hl).length+Object.keys(S.journal).length+Object.keys(S.rnotes).length;
  var days=S.lastBackup?(Date.now()-new Date(S.lastBackup).getTime())/864e5:999;
  if(n>0&&days>7)add(app,h("div",{class:"card"},h("div",{class:"note",text:S.lastBackup?"Your last backup was "+Math.floor(days)+" days ago.":"You haven't backed up your notes yet."}),h("div",{class:"row"},h("button",{class:"btn small gold",onclick:exportBackup,text:"Back up now"}))))}

// ---------- Setup ----------
function renderSetup(arg){
  var a=(arg||"").split(","),idx=Number(a[0])||0,streak=Number(a[1])||0,last=a[2]||"";
  if(S.progress&&!arg){idx=S.progress.idx;streak=S.progress.streak;last=S.progress.lastDate||""}
  app.textContent="";
  add(app,hero(reading(Math.min(idx,515)),"Welcome"));
  var sel=h("select",{class:"f","aria-label":"Current reading"});
  PLAN.books.forEach(function(b){var og=h("optgroup",{label:b.name});for(var i=b.first;i<b.first+b.n;i++)og.appendChild(h("option",{value:i,text:(i+1)+". "+PLAN.sections[i].ref+" – "+PLAN.sections[i].t}));sel.appendChild(og)});
  sel.value=String(idx);
  var stI=h("input",{type:"number",min:"0",value:String(streak)}),dI=h("input",{type:"date",value:last});
  add(app,h("section",{class:"card welcome"},window.Art?h("div",{class:"ornament",html:Art.ornament("lamp")}):null,h("h2",{text:"Where are you in the plan?"}),
    h("p",{class:"note",text:"Your progress, notes and journal are kept only on this phone. Choose the reading you are on now (the next one to read)."}),
    h("label",{class:"f"},"Current reading",sel),h("label",{class:"f"},"Current streak (days)",stI),h("label",{class:"f"},"Date you last completed a reading (optional)",dI),
    h("div",{class:"row"},h("button",{class:"btn gold",onclick:function(){
      var i=Number(sel.value),old=S.progress;var log=[];for(var k=0;k<i;k++){var prior=old&&old.log&&old.log.find(function(l){return l.idx===k});log.push(prior||{idx:k,date:k===i-1&&dI.value?dI.value:null})}
      S.progress={idx:i,streak:Number(stI.value)||0,best:Math.max(Number(stI.value)||0,old&&old.best||0),lastDate:dI.value||null,log:log};save();
      if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
      history.replaceState(null,"","#/today");render();startOfflineBasics()},text:"Save and start"}),
      S.progress?h("a",{class:"btn plain",href:"#/today",text:"Cancel"}):null),
    h("p",{class:"note",text:"Restoring from a backup file instead? Use More › Restore."}),
    h("button",{class:"btn small plain",onclick:importBackup,text:"Restore from a backup file"})))}

// ---------- Reader ----------
var readerState={};
function renderReader(o){
  var setts=S.settings,canon,ch1,ch2,rIdx=null,focusV=o.v||null;
  if(o.reading!=null&&o.reading>=0&&o.reading<=515){var r=reading(o.reading|0);rIdx=r.idx;canon=r.canon;ch1=r.ch1;ch2=r.ch2}
  else{canon=o.canon||readerState.canon||(S.progress?reading(Math.min(S.progress.idx,515)).canon:40);ch1=ch2=o.ch||readerState.ch||1}
  canon=Math.min(66,Math.max(1,canon));ch1=Math.min(CHAPTERS[canon-1],Math.max(1,ch1));ch2=Math.min(CHAPTERS[canon-1],Math.max(ch1,ch2));
  readerState={canon:canon,ch:ch1,reading:rIdx,ch2:ch2};
  var tr=setts.tr;if(!trAvail(tr,canon))tr="BSB";
  // Top bar
  var bookSel=h("select",{"aria-label":"Book"},CANON.map(function(n,i){return h("option",{value:i+1,text:n})}));bookSel.value=canon;
  var chSel=h("select",{"aria-label":"Chapter"});for(var c=1;c<=CHAPTERS[canon-1];c++)chSel.appendChild(h("option",{value:c,text:c}));chSel.value=ch1;
  bookSel.onchange=function(){go("#/bible/"+bookSel.value+"/1")};chSel.onchange=function(){go("#/bible/"+canon+"/"+chSel.value)};
  var trSel=h("select",{"aria-label":"Translation"},TRS.map(function(t){return h("option",{value:t.code,text:t.short,disabled:!trAvail(t.code,canon)})}));trSel.value=tr;
  trSel.onchange=function(){S.settings.tr=trSel.value;save();render()};
  var bar=h("div",{class:"rbar"},bookSel,chSel,h("span",{class:"grow"}),trSel,
    h("button",{class:"icon","aria-label":"Compare translations",onclick:compareSheet,html:icon("cols")}),
    h("button",{class:"icon","aria-label":"Listen",onclick:function(){listenChoice(null)},html:icon("speaker")}),
    window.Appearance?h("button",{class:"icon aa","aria-label":"Reading appearance",onclick:function(){Appearance.openPanel()},text:"Aa"}):null);
  add(app,bar);
  var head=h("div",{});
  if(rIdx!=null){var r2=reading(rIdx);add(head,h("div",{class:"card reading",style:"margin-top:4px"},h("div",{class:"sub",text:"Reading "+(rIdx+1)+" of 516"+(S.progress&&S.progress.idx===rIdx?" · today":"")}),h("h2",{text:r2.ref}),h("div",{class:"title",text:r2.title}),
    h("div",{class:"row"},h("a",{class:"btn small plain",href:"#/c/"+rIdx,text:"Commentary"}),h("a",{class:"btn small plain",href:"#/notes/"+rIdx,text:"Notes"}),h("a",{class:"btn small plain esv",href:r2.esvUrl,target:"_blank",rel:"noopener",text:"ESV ↗"}))))}
  else{var ri=readingFor(canon,ch1);add(head,h("div",{class:"row",style:"justify-content:space-between;margin-top:4px"},
    ri!=null?h("a",{class:"note",href:"#/read/"+ri,text:"Part of reading "+(ri+1)+": "+PLAN.sections[ri].ref}):h("span"),
    h("a",{class:"note esv",href:"https://www.esv.org/"+encodeURIComponent(CANON[canon-1]).replace(/%20/g,"+")+"+"+ch1+"/",target:"_blank",rel:"noopener",text:"ESV ↗"})))}
  add(app,head);
  var rinfo={canon:canon,ch1:ch1,ch2:ch2,tr:tr,reading:rIdx,bar:bar,head:head};HOOKS.reader.forEach(function(f){try{f(null,rinfo)}catch(e){console.error(e)}});
  var cmp=(setts.cmp||[]).filter(function(x){return x!==tr});
  if(cmp.length){add(app,h("div",{class:"cmp"},"Comparing:",h("span",{class:"chip",text:TRMAP[tr].short}),cmp.map(function(code){return h("span",{class:"chip"},TRMAP[code].short,h("button",{"aria-label":"Remove "+TRMAP[code].short,onclick:function(){S.settings.cmp=S.settings.cmp.filter(function(x){return x!==code});save();render()},text:"×"}))}),
    h("button",{class:"linkbtn",onclick:function(){S.settings.layout=layoutMode(cmp.length)==="grid"?"stack":"grid";save();render()},text:layoutMode(cmp.length)==="grid"?"Stack":"Side by side"})))}
  var body=h("div",{class:"text"+(setts.lines?" lines":"")});add(app,body);
  var nav=h("div",{class:"row",style:"justify-content:space-between;margin-top:8px"});add(app,nav);
  var prev=prevCh(canon,ch1),next=nextCh(canon,ch2);
  if(rIdx!=null){if(rIdx>0)nav.appendChild(h("a",{class:"btn small plain",href:"#/read/"+(rIdx-1),text:"‹ "+PLAN.sections[rIdx-1].ref}));nav.appendChild(h("span"));if(rIdx<515)nav.appendChild(h("a",{class:"btn small plain",href:"#/read/"+(rIdx+1),text:PLAN.sections[rIdx+1].ref+" ›"}))}
  else{nav.appendChild(prev?h("a",{class:"btn small plain",href:"#/bible/"+prev[0]+"/"+prev[1],text:"‹ "+CANON[prev[0]-1]+" "+prev[1]}):h("span"));nav.appendChild(next?h("a",{class:"btn small plain",href:"#/bible/"+next[0]+"/"+next[1],text:CANON[next[0]-1]+" "+next[1]+" ›"}):h("span"))}
  if(rIdx!=null&&S.progress&&S.progress.idx===rIdx)add(app,h("div",{class:"row",style:"justify-content:center;margin-top:8px"},h("button",{class:"btn gold",onclick:function(){markComplete();go("#/today")},text:"Mark complete"})));
  body.appendChild(h("div",{class:"skel",role:"status","aria-label":"Loading "+TRMAP[tr].name,html:"<b></b><i></i><i></i><i></i><i class=s></i><i></i><i></i><i class=s></i>"}));
  var chs=[];for(var k=ch1;k<=ch2;k++)chs.push(k);
  var codes=[tr].concat(cmp);
  Promise.all(chs.map(function(chn){return Promise.all(codes.map(function(code){return chapterVerses(code,canon,chn).catch(function(){return "offline"})}))})).then(function(all){
    body.textContent="";
    var mode=cmp.length?layoutMode(cmp.length):"single";
    all.forEach(function(texts,ci){var chn=chs[ci];
      body.appendChild(h("div",{class:"chh"},h("span",{text:CANON[canon-1]+" "+chn}),ci===0&&HOOKS.routes.pages?modeSwitch(rIdx,canon,chn):h("span",{class:"pill",text:TRMAP[tr].short})));
      var primary=texts[0];
      if(primary==="offline"||!primary){body.appendChild(h("p",{class:"note",text:"This chapter isn't saved on this phone yet and you're offline. Download translations under More › Offline library."}));return}
      if(!primary.some(function(v){return v.t})){body.appendChild(h("p",{class:"note",text:"This chapter's text is missing from the app's copy of "+TRMAP[tr].name+". Choose another translation above."}));return}
      var note=versNote(tr,canon,primary);if(note)body.appendChild(h("p",{class:"note",text:note}));
      if(mode==="single"){var para=h("div",{});primary.forEach(function(v){if(v.t)para.appendChild(verseEl(canon,chn,v,tr));para.appendChild(document.createTextNode(" "))});body.appendChild(para)}
      else if(mode==="grid"){var grid=h("div",{class:"grid",style:"grid-template-columns:repeat("+codes.length+",minmax(0,1fr))"});
        codes.forEach(function(code){grid.appendChild(h("div",{class:"h",text:TRMAP[code].short}))});
        var maxV=Math.max.apply(null,texts.map(function(t){return Array.isArray(t)?t.reduce(function(m,v){return Math.max(m,v.n)},0):0}));
        for(var vn=1;vn<=maxV;vn++){codes.forEach(function(code,j){var t=texts[j],v=Array.isArray(t)?t.find(function(x){return x.n===vn}):null;
          var cell=h("div",{class:"cell"});
          if(!Array.isArray(t))cell.appendChild(h("span",{class:"na",text:t==="offline"?"Not saved offline":"Not in this translation"}));
          else if(v&&v.t)cell.appendChild(j===0?verseEl(canon,chn,v,code):h("span",{},h("sup",{style:"font-size:.62em;color:var(--gold);font-weight:bold;margin-right:3px",text:v.label||vn}),v.t));
          else cell.appendChild(h("span",{class:"na",text:"–"}));
          grid.appendChild(cell)})}
        body.appendChild(grid)}
      else{var st=h("div",{class:"stack"});primary.forEach(function(v){if(!v.t)return;var row=h("div",{class:"vrow"},verseEl(canon,chn,v,tr));
          codes.slice(1).forEach(function(code,j){var t=texts[j+1];if(!Array.isArray(t)){row.appendChild(h("span",{class:"alt"},h("b",{text:TRMAP[code].short}),t==="offline"?"Not saved offline":"Not in this translation"));return}
            var w=t.find(function(x){return x.n===v.n});row.appendChild(h("span",{class:"alt"},h("b",{text:TRMAP[code].short+(w&&w.label?" "+w.label:"")}),w&&w.t?w.t:"–"))});
          st.appendChild(row)});body.appendChild(st)}
    });
    rinfo.mode=mode;HOOKS.reader.forEach(function(f){try{f(body,rinfo)}catch(e){console.error(e)}});
    if(focusV){var el=body.querySelector('[data-v="'+canon+"."+ch1+"."+focusV+'"]');if(el){el.classList.add("sel");setTimeout(function(){el.scrollIntoView({block:"center"})},50)}}
  })}
function modeSwitch(rIdx,canon,ch){
  return h("span",{class:"modesw",role:"group","aria-label":"Reading style"},h("button",{class:"on","aria-pressed":"true",onclick:function(){if(rIdx!=null)S.settings.readMode="scroll";else S.settings.bibleMode="scroll";save()},text:"Scroll"}),
    h("button",{"aria-pressed":"false",onclick:function(){if(rIdx!=null)S.settings.readMode="pages";else S.settings.bibleMode="pages";save();go(rIdx!=null?"#/pages/"+rIdx:"#/pages/b/"+canon+"/"+ch)},text:"Pages"}))}
function layoutMode(n){var l=S.settings.layout;if(l==="grid"||l==="stack")return l;return (window.innerWidth>=700||n<=1)?"grid":"stack"}
function versNote(code,canon,verses){var l=verses.find(function(v){return v.label});if(!l)return code==="JPS"&&canon===19?"JPS numbers psalm titles as verse 1, so verse numbers can run one ahead of English Bibles.":null;
  return TRMAP[code].short+" numbers this passage differently: it is "+(code==="DRA"&&canon===19?"Psalm ":"chapter ")+l.label.split(":")[0]+(code==="DRA"?" in the Vulgate numbering.":" in the Hebrew numbering.")}
function prevCh(b,c){if(c>1)return [b,c-1];if(b>1)return [b-1,CHAPTERS[b-2]];return null}
function nextCh(b,c){if(c<CHAPTERS[b-1])return [b,c+1];if(b<66)return [b+1,1];return null}
function vkey(b,c,v){return b+"."+c+"."+v}
function verseEl(canon,ch,v,code){var k=vkey(canon,ch,v.n);
  var el=h("span",{class:"vs"+(S.hl[k]?" hl-"+S.hl[k]:""),"data-v":k},h("sup",{text:v.label&&code!=="BSB"?v.label:v.n}),v.t);
  if(S.notes[k])el.appendChild(h("i",{class:"nm",title:"Has a note"}));
  el.addEventListener("click",function(){verseSheet(canon,ch,v,code,el)});return el}
function compareSheet(){
  var canon=readerState.canon,box=h("div",{class:"list"});
  TRS.forEach(function(t){if(t.code===S.settings.tr)return;var on=(S.settings.cmp||[]).indexOf(t.code)>=0;
    var cb=h("input",{type:"checkbox",checked:on,style:"width:22px;height:22px"});
    cb.onchange=function(){var a=(S.settings.cmp||[]).filter(function(x){return x!==t.code});if(cb.checked)a.push(t.code);if(a.length>3){cb.checked=false;toast("Up to three at a time.");return}S.settings.cmp=a;save()};
    box.appendChild(h("label",{class:"it",style:"align-items:center"},h("span",{},t.name+" ("+t.year+")",h("div",{class:"m",text:t.books==="ot"?"Old Testament only":t.books==="nt"?"New Testament only":""})),cb))});
  openSheet(h("h3",{text:"Compare with (up to three)"}),box,h("div",{class:"row"},h("button",{class:"btn gold",onclick:function(){closeSheet();render()},text:"Done"}),h("button",{class:"btn plain",onclick:function(){S.settings.cmp=[];save();closeSheet();render()},text:"Clear"})))}

// ---------- Verse sheet ----------
var sheetEls=null;
// Sheets take focus when they open (so VoiceOver and keyboards start inside), close with
// Escape, and hand focus back to what opened them.
var sheetFrom=null;
function openSheet(){closeSheet();var bg=h("div",{class:"sheet-bg",onclick:closeSheet}),sh=h("div",{class:"sheet",role:"dialog","aria-modal":"true",tabindex:"-1"});
  for(var i=0;i<arguments.length;i++)add(sh,arguments[i]);sheetFrom=document.activeElement;document.body.appendChild(bg);document.body.appendChild(sh);sheetEls=[bg,sh];
  if(!sh.getAttribute("aria-label")){var t=sh.querySelector("h3");if(t)sh.setAttribute("aria-label",t.textContent)}
  try{sh.focus({preventScroll:true})}catch(e){}return sh}
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&sheetEls){e.preventDefault();e.stopPropagation();closeSheet()}},true);
function closeSheet(){if(sheetEls){var had=sheetEls[1].contains(document.activeElement);sheetEls.forEach(function(e){e.remove()});sheetEls=null;
    var f=sheetFrom;sheetFrom=null;if(had&&f&&f.isConnected&&f.focus)try{f.focus({preventScroll:true})}catch(e){}}document.querySelectorAll(".vs.sel").forEach(function(e){e.classList.remove("sel")})}
function verseSheet(canon,ch,v,code,el){
  var k=vkey(canon,ch,v.n),ref=CANON[canon-1]+" "+ch+":"+v.n;
  el.classList.add("sel");
  var sw=h("div",{class:"swatches"});
  HL.forEach(function(c){sw.appendChild(h("button",{class:S.hl[k]===c?"on":"",style:"background:"+HLC[c],"aria-label":"Highlight "+c,onclick:function(){S.hl[k]=c;save();el.className="vs sel hl-"+c;closeSheet()}}))});
  sw.appendChild(h("button",{style:"background:var(--deep);color:var(--mute);font-size:18px","aria-label":"Remove highlight",text:"×",onclick:function(){delete S.hl[k];save();el.className="vs";closeSheet()}}));
  var ta=h("textarea",{placeholder:"Note on "+ref});ta.value=S.notes[k]?S.notes[k].t:"";
  var sh=openSheet(h("h3",{text:ref+" · "+TRMAP[code].short}),h("div",{style:"font-size:15px;color:var(--ivory)",text:v.t}),
    h("div",{class:"lbl",text:"Highlight"}),sw,h("div",{class:"lbl",text:"Note"}),ta,
    h("div",{class:"row"},h("button",{class:"btn gold small",onclick:function(){var t=ta.value.trim();if(t)S.notes[k]={t:t,at:new Date().toISOString(),tr:code};else delete S.notes[k];save();closeSheet();render()},text:"Save note"}),
      h("button",{class:"btn plain small",onclick:function(){primeSpeech();closeSheet();listenFrom(k)},text:"Listen from here"}),
      h("button",{class:"btn plain small",onclick:function(){copyText(ref+" ("+TRMAP[code].short+") "+v.t)},text:"Copy"}),
      HOOKS.verse.map(function(f){try{return f(canon,ch,v,code)}catch(e){console.error(e);return null}})),
    window.Study?window.Study.verseTools(canon,ch,v.n):h("p",{class:"note",text:"Greek and Hebrew words, cross-references and classic commentaries come in the next update."}));
  return sh}
function copyText(t){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){toast("Copied")},function(){toast("Copy not available")})}

// ---------- Speech (phone's built-in voice) ----------
var SP={q:[],i:0,on:false,paused:false,label:"",sleepAt:0,sleepT:null,bar:null,onEnd:null};
var synth=window.speechSynthesis;
function voices(){return synth?synth.getVoices().filter(function(v){return /^en/i.test(v.lang)}):[]}
function pickVoice(){var vs=voices(),want=S.settings.voice;return vs.find(function(v){return v.voiceURI===want})||vs.find(function(v){return /en-US/.test(v.lang)&&/Enhanced|Premium/.test(v.name)})||vs.find(function(v){return /en-US/.test(v.lang)})||vs[0]||null}
// Two voices: the offline voice (plays as audio, so it works with the silent switch on)
// when it has been downloaded, otherwise the phone's built-in voice.
function offlineReady(){return !!(window.OfflineVoice&&OfflineVoice.installed())}
function defaultEngine(){return offlineReady()&&S.settings.engine!=="phone"?"offline":"phone"}
// The offline voice works sentence by sentence, so long paragraphs start quickly.
function sentences(t){if(window.VoiceText)return VoiceText.split(t);var parts=(t.match(/[^.!?;]+[.!?;]+["”’')\]]*\s*|[^.!?;]+$/g)||[t]).map(function(x){return x.trim()}).filter(Boolean),out=[];
  parts.forEach(function(x){if(out.length&&(out[out.length-1].length<40||x.length<12)&&out[out.length-1].length+x.length<300)out[out.length-1]+=" "+x;else out.push(x)});
  var res=[];out.forEach(function(x){while(x.length>320){var cut=x.lastIndexOf(",",300);if(cut<80)cut=x.lastIndexOf(" ",300);res.push(x.slice(0,cut+1).trim());x=x.slice(cut+1).trim()}if(x)res.push(x)});return res}
// The offline voice reads a sentence that runs across verses in one go (a verse ending in a
// comma read on its own sounds like a full stop), then splits it into sentences; "\n" marks
// the end of a verse or paragraph for a slightly longer pause.
function offlineQueue(items){var q=[],buf=null,end=/[.!?]["”’'\)\]]*$/;
  function flush(){if(!buf)return;var ss=sentences(buf.t);ss.forEach(function(t,j){q.push({t:j===ss.length-1?t+"\n":t,k:buf.k,ks:buf.ks,pos:buf.pos})});buf=null}
  items.forEach(function(it){var t=String(it.t||"").trim();if(!t)return;
    if(buf&&buf.k&&it.k&&!end.test(buf.t)&&buf.t.length+t.length<260){buf.t+=" "+t;buf.ks.push(it.k)}else{flush();buf={t:t,k:it.k,ks:it.k?[it.k]:null,pos:it.pos}}
    if(end.test(t))flush()});
  flush();return q}
function speakQueue(items,label,engine){
  engine=engine||SP.want||defaultEngine();SP.want=null;
  if(engine==="phone"&&!synth){toast("This browser has no built-in voice.");return}
  if(window.Recorded)Recorded.stop();stopSpeech();
  if(engine==="offline"){OfflineVoice.unlock();items=offlineQueue(items)}
  SP.engine=engine;SP.q=items;SP.i=0;SP.on=true;SP.paused=false;SP.label=label;showPlayer();speakNext()}
function speakNext(){
  if(!SP.on)return;
  if(SP.sleepAt&&Date.now()>=SP.sleepAt){stopSpeech();toast("Sleep timer ended playback.");return}
  if(SP.i>=SP.q.length){if(S.settings.keepReading&&SP.src)continueNextChapter();else stopSpeech();return}
  var it=SP.q[SP.i];
  document.querySelectorAll(".speaking").forEach(function(e){e.classList.remove("speaking")});
  (it.ks||(it.k?[it.k]:[])).forEach(function(k,j){var el=document.querySelector('[data-v="'+k+'"]');if(el){el.classList.add("speaking");if(!j){if(HOOKS.follow)HOOKS.follow(el);else el.scrollIntoView({block:"center",behavior:window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}}});
  if(SP.engine==="offline"){var me=SP.i;SP.cur=me;
    OfflineVoice.play(it.t,S.settings.rate||1,function(){if(SP.on&&!SP.paused&&SP.cur===me){SP.i++;speakNext()}},
      function(e){if(!SP.on||SP.cur!==me)return;if(SP.i===0&&!SP.warned){SP.warned=true;toast("The offline voice couldn't start. Using the phone's voice instead.");SP.engine="phone";speakNext();return}SP.i++;speakNext()});
    for(var a=1;a<=2;a++)if(SP.q[SP.i+a])OfflineVoice.prefetch(SP.q[SP.i+a].t);
    updatePlayer();return}
  var u=new SpeechSynthesisUtterance(it.t);var v=pickVoice();if(v){u.voice=v;u.lang=v.lang}else u.lang="en-US";
  u.rate=S.settings.rate||1;
  u.onend=function(){if(SP.on&&!SP.paused&&SP.cur===u){SP.i++;speakNext()}};
  u.onerror=function(e){if(SP.on&&!SP.paused&&SP.cur===u&&e.error!=="interrupted"&&e.error!=="canceled"){SP.i++;speakNext()}};
  SP.cur=u;synth.speak(u);updatePlayer()}
function pauseSpeech(){if(!SP.on)return;
  if(SP.engine==="offline"){SP.paused=!SP.paused;if(SP.paused)OfflineVoice.pause();else OfflineVoice.resume();updatePlayer();return}
  if(SP.paused){SP.paused=false;speakNext()}else{SP.paused=true;SP.cur=null;synth.cancel()}updatePlayer()}
// "Keep reading": when the passage ends, go on into the next chapter (and the next
// book), for listening at night. Works with the sleep timer, which still stops it.
function keepReadingButton(){var on=!!S.settings.keepReading;
  var b=h("button",{class:"keep"+(on?" on":""),"aria-label":"Keep reading into the next chapter","aria-pressed":String(on),title:"Keep reading into the next chapter",text:"∞"});
  b.onclick=function(){S.settings.keepReading=!S.settings.keepReading;save();document.querySelectorAll(".player .keep").forEach(function(x){x.classList.toggle("on",S.settings.keepReading);x.setAttribute("aria-pressed",String(S.settings.keepReading))});
    toast(S.settings.keepReading?"Keep reading is on: it will carry on into the next chapter.":"Keep reading is off: it stops at the end of this passage.")};return b}
// When the text being followed is on screen in the scroll reader, move it along too.
function followChapter(b,c){if(/^#\/(read|bible)\//.test(location.hash)){readerState={canon:b,ch:c,reading:null,ch2:c};go("#/bible/"+b+"/"+c)}}
function continueNextChapter(){var n=nextCh(SP.src.canon,SP.src.ch);if(!n){stopSpeech();toast("You've reached the end of Revelation.");return}
  var tr=trAvail(SP.src.tr,n[0])?SP.src.tr:"BSB";
  chapterVerses(tr,n[0],n[1]).then(function(vs){if(!SP.on)return;if(!vs)throw new Error("missing");
    var q=[{t:CANON[n[0]-1]+", chapter "+n[1]+".",pos:CANON[n[0]-1]+" "+n[1]}];vs.forEach(function(v){if(v.t)q.push({t:spoken(v.t),k:vkey(n[0],n[1],v.n),pos:CANON[n[0]-1]+" "+n[1]+":"+v.n})});
    if(SP.engine==="offline")q=offlineQueue(q);
    SP.q=SP.q.concat(q);SP.src={canon:n[0],ch:n[1],tr:tr};SP.label=CANON[n[0]-1]+" "+n[1]+" · "+TRMAP[tr].short;
    var lab=SP.bar&&SP.bar.querySelector(".lab");if(lab)lab.textContent=SP.label;
    followChapter(n[0],n[1]);setTimeout(speakNext,followChapter&&/^#\/bible\//.test(location.hash)?700:60)})
    .catch(function(){stopSpeech();toast("The next chapter isn't saved on this phone yet.",4000)})}
function stopSpeech(){SP.on=false;SP.paused=false;SP.cur=null;SP.warned=false;if(window.OfflineVoice)OfflineVoice.stop();if(synth)synth.cancel();clearTimeout(SP.sleepT);SP.sleepAt=0;document.querySelectorAll(".speaking").forEach(function(e){e.classList.remove("speaking")});hidePlayer()}
function skip(n){if(!SP.on)return;SP.i=Math.max(0,Math.min(SP.q.length-1,SP.i+n));SP.paused=false;SP.cur=null;if(SP.engine==="offline")OfflineVoice.stop();else synth.cancel();setTimeout(speakNext,60)}
function showPlayer(){if(SP.bar)SP.bar.remove();
  var rate=h("select",{"aria-label":"Speed"},[0.75,0.9,1,1.1,1.25,1.5,1.75,2].map(function(r){return h("option",{value:r,text:r+"×"})}));rate.value=String(S.settings.rate||1);
  rate.onchange=function(){S.settings.rate=Number(rate.value);save();if(SP.engine==="offline"){OfflineVoice.setRate(S.settings.rate);return}if(SP.on&&!SP.paused){SP.cur=null;synth.cancel();setTimeout(speakNext,60)}};
  var sleep=h("select",{"aria-label":"Sleep timer"},h("option",{value:"0",text:"Sleep: off"}),[10,15,20,30,45,60].map(function(m){return h("option",{value:m,text:m+" min"})}));
  sleep.onchange=function(){clearTimeout(SP.sleepT);var m=Number(sleep.value);SP.sleepAt=m?Date.now()+m*6e4:0;if(m)SP.sleepT=setTimeout(function(){if(SP.on){stopSpeech();toast("Sleep timer ended playback.")}},m*6e4);updatePlayer()};
  SP.bar=h("div",{class:"player",role:"region","aria-label":"Audio player"},
    h("button",{"aria-label":"Back",onclick:function(){skip(-1)},text:"‹‹"}),
    h("button",{class:"pp","aria-label":"Play or pause",onclick:pauseSpeech,text:"❚❚"}),
    h("button",{"aria-label":"Forward",onclick:function(){skip(1)},text:"››"}),
    h("div",{class:"t"},h("span",{class:"lab",text:SP.label}),h("small",{class:"pos"})),rate,sleep,
    keepReadingButton(),
    h("button",{"aria-label":"Stop",onclick:stopSpeech,text:"✕"}));
  document.body.appendChild(SP.bar);document.body.classList.add("playing")}
function updatePlayer(){if(!SP.bar)return;$(".pp",SP.bar).textContent=SP.paused?"▶":"❚❚";var it=SP.q[SP.i];$(".pos",SP.bar).textContent=(it&&it.pos?it.pos+" · ":"")+(SP.i+1)+" of "+SP.q.length+(SP.sleepAt?" · sleep "+new Date(SP.sleepAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}):"")}
function hidePlayer(){if(SP.bar){SP.bar.remove();SP.bar=null}document.body.classList.remove("playing")}
function listenFrom(startKey){
  var st=readerState,tr=trAvail(S.settings.tr,st.canon)?S.settings.tr:"BSB",chs=[];for(var c=st.ch;c<=st.ch2;c++)chs.push(c);
  Promise.all(chs.map(function(c){return chapterVerses(tr,st.canon,c)})).then(function(all){
    var q=[];all.forEach(function(vs,i){if(!vs)return;q.push({t:CANON[st.canon-1]+", chapter "+chs[i]+".",pos:CANON[st.canon-1]+" "+chs[i]});vs.forEach(function(v){if(v.t)q.push({t:spoken(v.t),k:vkey(st.canon,chs[i],v.n),pos:CANON[st.canon-1]+" "+chs[i]+":"+v.n})})});
    var start=0;if(startKey){start=q.findIndex(function(x){return x.k===startKey});if(start<0)start=0}
    speakQueue(q,CANON[st.canon-1]+" "+st.ch+(st.ch2>st.ch?"–"+st.ch2:"")+" · "+TRMAP[tr].short);SP.src={canon:st.canon,ch:st.ch2,tr:tr};if(startKey){start=SP.q.findIndex(function(x){return x.k===startKey||(x.ks&&x.ks.indexOf(startKey)>=0)});if(start<0)start=0}SP.i=start;if(start){SP.cur=null;if(SP.engine==="offline")OfflineVoice.stop();else if(synth)synth.cancel();setTimeout(speakNext,60)}
  }).catch(function(){toast("That text isn't saved offline yet.")})}
// iPhone only lets speech start during a tap. Speak a silent word right away so the
// real reading, which starts after the passage loads, is allowed to follow.
function primeSpeech(engine){engine=engine||defaultEngine();SP.want=engine;
  if(engine==="offline"){OfflineVoice.unlock();return}
  if(!synth)return;try{synth.cancel();var u=new SpeechSynthesisUtterance(" ");u.volume=0;synth.speak(u)}catch(e){}}
function readHash(idx){return (S.settings.readMode!=="scroll"&&HOOKS.routes.pages?"#/pages/":"#/read/")+idx}
function listenReading(idx){if(!SP.want)primeSpeech();go(readHash(idx));setTimeout(function(){listenFrom(null)},400)}
function listenChoice(idx){
  var st=readerState,b,c1,c2,label;
  if(idx!=null){var r=reading(idx);b=r.canon;c1=r.ch1;c2=r.ch2;label=r.ref}else{b=st.canon;c1=st.ch;c2=st.ch2;label=CANON[b-1]+" "+c1+(c2>c1?"–"+c2:"")}
  var tr=trAvail(S.settings.tr,b)?S.settings.tr:"BSB";
  openSheet(h("h3",{text:"Listen to "+label}),
    h("button",{class:"btn gold",onclick:function(){closeSheet();if(idx!=null)go(readHash(idx));if(window.Recorded)Recorded.playRange(b,c1,c2,label)},text:"Recorded narration (BSB)"}),
    h("div",{class:"note",text:"Barry Hays reads the Berean Standard Bible. Streams online, or plays offline once the book is saved under More."}),
    offlineReady()?h("button",{class:"btn ghost",onclick:function(){primeSpeech("offline");closeSheet();if(idx!=null)listenReading(idx);else listenFrom(null)},text:"Offline voice: "+OfflineVoice.VOICES.filter(function(v){return v.id===OfflineVoice.installed()})[0].name+" ("+TRMAP[tr].short+")"}):null,
    offlineReady()?h("div",{class:"note",text:"Any translation, fully offline, and plays with the silent switch on."}):null,
    h("button",{class:"btn plain",onclick:function(){primeSpeech("phone");closeSheet();if(idx!=null)listenReading(idx);else listenFrom(null)},text:"Phone's voice ("+TRMAP[tr].short+")"}),
    h("div",{class:"note",text:offlineReady()?"Siri's voice. Muted when the silent switch is on.":"Works for any translation, fully offline. Muted when the silent switch is on; download the offline voice under More to listen on silent."}))}
function spoken(t){return t.replace(/[\[\]¶]/g,"").replace(/--/g," – ")}
function listenCommentary(page,r){var q=[];page.querySelectorAll("p,h3,.pull,li").forEach(function(el){if(el.closest(".row"))return;var t=el.textContent.trim();if(t&&!/^Commentary refers to/.test(t))q.push({t:t,pos:"Commentary"})});speakQueue(q,"Commentary · "+r.ref)}
if(synth&&synth.onvoiceschanged!==undefined)synth.onvoiceschanged=function(){};

// ---------- Commentary page for any reading ----------
function renderCommentaryPage(idx){
  if(isNaN(idx)||idx<0||idx>515)return renderPast();
  var r=reading(idx);document.documentElement.style.setProperty("--accent",ACCENT[r.motif]);
  add(app,hero(r,"Reading "+(idx+1)+" of 516"));
  add(app,h("section",{class:"card reading"},h("h2",{text:r.ref}),h("div",{class:"title",text:r.title}),
    h("div",{class:"row"},h("a",{class:"btn gold small",href:"#/read/"+idx,text:"Read the passage"}),h("a",{class:"btn plain small",href:"#/notes/"+idx,text:"Notes"}),h("a",{class:"btn plain small",href:r.esvUrl,target:"_blank",rel:"noopener",text:"ESV ↗"}))));
  var box=h("div",{});add(app,box);showCommentary(box,idx,S.progress&&S.progress.idx===idx)}

function renderPast(){
  add(app,h("h2",{style:"margin-top:16px",text:"Past readings"}));
  var log=(S.progress&&S.progress.log||[]).slice().reverse();
  var ix=COMM_INDEX&&COMM_INDEX.readings||{};
  if(!log.length)add(app,window.Art?Art.empty("book","No readings yet","Readings you complete will be listed here."):h("p",{class:"note",text:"Readings you complete will be listed here."}));
  else add(app,h("div",{class:"list"},log.map(function(l){var r=reading(l.idx);return h("a",{href:"#/c/"+l.idx},h("span",{},r.ref,h("div",{class:"m",text:r.title+(ix[l.idx]?"":" · no commentary")})),h("span",{class:"r",text:l.date?short(l.date):""}))})));
  var ahead=Object.keys(ix).map(Number).filter(function(i){return !S.progress||i>=S.progress.idx}).sort(function(a,b){return a-b});
  if(ahead.length){add(app,h("h3",{class:"lbl",style:"margin-top:8px",text:"Ready ahead"}));add(app,h("div",{class:"list"},ahead.map(function(i){var r=reading(i);return h("a",{href:"#/c/"+i},h("span",{},r.ref,h("div",{class:"m",text:r.title})),h("span",{class:"r",text:"Reading "+(i+1)}))})))}}

// ---------- Notes ----------
function rangeKeys(idx){var r=reading(idx);return function(k){var p=k.split(".").map(Number);return p[0]===r.canon&&p[1]>=r.ch1&&p[1]<=r.ch2}}
function renderNotes(){
  add(app,h("div",{class:"row",style:"justify-content:space-between;margin-top:16px"},h("h2",{text:"Notes"}),h("div",{class:"row"},h("a",{class:"btn small plain",href:"#/highlights",text:"Highlights"}),h("a",{class:"btn small plain",href:"#/journal",text:"Journal"}))));
  var ids={};function mark(k){var p=k.split(".").map(Number),ri=readingFor(p[0],p[1]);if(ri!=null)ids[ri]=1}
  Object.keys(S.notes).forEach(mark);Object.keys(S.hl).forEach(mark);Object.keys(S.rnotes).forEach(function(i){ids[i]=1});Object.keys(S.journal).forEach(function(i){ids[i]=1});
  if(S.progress&&S.progress.idx<=515)ids[S.progress.idx]=1;
  var list=Object.keys(ids).map(Number).sort(function(a,b){return a-b});
  add(app,h("p",{class:"note",text:"A notes page for each reading: your verse notes, highlights, a note on the whole reading and your journal answer."}));
  var pick=h("select",{class:"f","aria-label":"Open any reading's notes"});PLAN.sections.forEach(function(s,i){pick.appendChild(h("option",{value:i,text:(i+1)+". "+s.ref}))});
  if(S.progress)pick.value=String(Math.min(S.progress.idx,515));
  pick.onchange=function(){go("#/notes/"+pick.value)};
  add(app,h("div",{class:"card"},h("h3",{text:"Open any reading's notes"}),pick));
  add(app,h("div",{class:"list"},list.map(function(i){var r=reading(i),inR=rangeKeys(i);
    var n=Object.keys(S.notes).filter(inR).length,hl=Object.keys(S.hl).filter(inR).length;
    var bits=[];if(n)bits.push(n+" note"+(n>1?"s":""));if(hl)bits.push(hl+" highlight"+(hl>1?"s":""));if(S.rnotes[i])bits.push("reading note");if(S.journal[i])bits.push("journal");
    return h("a",{href:"#/notes/"+i},h("span",{},r.ref,h("div",{class:"m",text:bits.join(" · ")||"Nothing yet"})),h("span",{class:"r",text:"#"+(i+1)}))})));
}
function renderReadingNotes(idx){
  if(isNaN(idx)||idx<0||idx>515)return renderNotes();
  var r=reading(idx),inR=rangeKeys(idx);
  add(app,h("div",{style:"margin-top:16px"},h("a",{href:"#/notes",class:"note",text:"‹ All notes"})));
  add(app,h("section",{class:"card reading"},h("div",{class:"sub",text:"Reading "+(idx+1)+" of 516"}),h("h2",{text:r.ref}),h("div",{class:"title",text:r.title}),
    h("div",{class:"row"},h("a",{class:"btn small gold",href:"#/read/"+idx,text:"Read"}),h("a",{class:"btn small plain",href:"#/c/"+idx,text:"Commentary"}))));
  var ta=h("textarea",{placeholder:"Thoughts on the whole reading"});ta.value=S.rnotes[idx]||"";
  ta.addEventListener("input",function(){var v=ta.value.trim();if(v)S.rnotes[idx]=ta.value;else delete S.rnotes[idx];save()});
  add(app,h("div",{class:"card"},h("h3",{text:"Reading note"}),ta));
  var j=S.journal[idx];
  var jbox=h("div",{class:"card"},h("h3",{text:"Journal · Carry this today"}));
  if(j&&j.q)jbox.appendChild(h("p",{style:"margin:0;color:var(--pale)",text:j.q}));
  var jt=h("textarea",{placeholder:"Your answer"});jt.value=j?j.a:"";jt.addEventListener("input",function(){saveJournal(idx,(S.journal[idx]&&S.journal[idx].q)||jq||"",jt.value)});
  var jq=null;jbox.appendChild(jt);add(app,jbox);
  if(!(j&&j.q))getComm(idx).then(function(C){if(C.carry&&C.carry.question){jq=C.carry.question;jt.insertAdjacentElement("beforebegin",h("p",{style:"margin:0;color:var(--pale)",text:jq}))}}).catch(function(){});
  var keys=Object.keys(Object.assign({},S.notes,S.hl)).filter(inR).sort(function(a,b){var x=a.split(".").map(Number),y=b.split(".").map(Number);return x[1]-y[1]||x[2]-y[2]});
  var vb=h("div",{class:"card"},h("h3",{text:"Verse notes and highlights"}));add(app,vb);
  if(!keys.length){vb.appendChild(h("p",{class:"note",text:"Tap any verse while reading to highlight it or add a note."}));return}
  var list=h("div",{class:"list"});vb.appendChild(list);
  keys.forEach(function(k){var p=k.split(".").map(Number),item=h("a",{href:"#/bible/"+p[0]+"/"+p[1]+"/"+p[2],style:"flex-direction:column;align-items:stretch"+(S.hl[k]?";border-left:5px solid "+HLC[S.hl[k]]:"")},h("strong",{text:CANON[p[0]-1]+" "+p[1]+":"+p[2]}));
    var vt=h("div",{class:"m"});item.appendChild(vt);if(S.notes[k])item.appendChild(h("div",{style:"white-space:pre-wrap;margin-top:6px",text:S.notes[k].t}));list.appendChild(item);
    chapterVerses("BSB",p[0],p[1]).then(function(vs){var v=vs&&vs.find(function(x){return x.n===p[2]});if(v)vt.textContent=v.t}).catch(function(){})})}
function renderJournal(){
  add(app,h("div",{class:"row",style:"justify-content:space-between;margin-top:16px"},h("h2",{text:"Journal"}),h("a",{class:"btn small plain",href:"#/notes",text:"Notes"})));
  var ids=Object.keys(S.journal).map(Number).sort(function(a,b){return b-a});
  if(!ids.length){add(app,window.Art?Art.empty("lamp","Your journal is empty","Each day's commentary ends with a “Carry this today” question. Your answers collect here."):h("p",{class:"note",text:"Each day's commentary ends with a “Carry this today” question. Your answers collect here."}));return}
  ids.forEach(function(i){var j=S.journal[i],r=reading(i);add(app,h("div",{class:"card"},h("div",{class:"row",style:"justify-content:space-between"},h("a",{href:"#/notes/"+i,text:r.ref}),h("span",{class:"sub",text:j.date?nice(j.date):""})),j.q?h("div",{style:"color:var(--pale)",text:j.q}):null,h("div",{style:"white-space:pre-wrap",text:j.a})))})}

// ---------- Search ----------
function renderSearch(q0,tr0){
  var inp=h("input",{type:"search","aria-label":"Search",placeholder:"Search Scripture, commentary and your notes",value:q0,enterkeyhint:"search"});
  var scope=h("select",{class:"f",style:"width:auto","aria-label":"Search in"},h("option",{value:"all",text:"Everything"}),h("option",{value:"bible",text:"Scripture"}),h("option",{value:"comm",text:"Commentary"}),h("option",{value:"mine",text:"My notes"}));
  var out=h("div",{style:"display:flex;flex-direction:column;gap:14px"});
  // Which Bible to search: any single translation, or all of them.
  var trSel=h("select",{class:"f",style:"width:auto","aria-label":"Translation to search"},TRS.map(function(t){return h("option",{value:t.code,text:t.short})}),h("option",{value:"ALL",text:"All translations"}));
  trSel.value=tr0&&(tr0==="ALL"||TRMAP[tr0])?tr0:(S.settings.searchTr&&(S.settings.searchTr==="ALL"||TRMAP[S.settings.searchTr])?S.settings.searchTr:S.settings.tr);
  add(app,h("div",{style:"margin-top:16px;display:flex;flex-direction:column;gap:10px"},h("h2",{text:"Search"}),inp,h("div",{class:"row"},scope,h("label",{class:"note",style:"display:flex;align-items:center;gap:6px"},"Bible:",trSel))),out);
  function run(){var q=inp.value.trim();history.replaceState(null,"","#/search?q="+encodeURIComponent(q)+(trSel.value!==S.settings.tr?"&tr="+trSel.value:""));out.textContent="";if(q.length<2)return;doSearch(q,scope.value,out,trSel.value)}
  inp.addEventListener("keydown",function(e){if(e.key==="Enter"){inp.blur();run()}});scope.onchange=run;
  trSel.onchange=function(){S.settings.searchTr=trSel.value;save();run()};
  if(window.Study&&window.Study.searchScopes)window.Study.searchScopes(scope);
  if(q0)run();else setTimeout(function(){inp.focus()},50)}
function hiText(t,re){var frag=document.createDocumentFragment(),last=0;t.replace(re,function(m,off){frag.appendChild(document.createTextNode(t.slice(last,off)));frag.appendChild(h("mark",{text:m}));last=off+m.length;return m});frag.appendChild(document.createTextNode(t.slice(last)));return frag}
function doSearch(q,scope,out,trPick){
  var re=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi");
  var gen=out._gen=(out._gen||0)+1; // a newer search, or leaving the page, stops this one
  function sec(title){var list=h("div",{class:"list"}),c=h("span",{class:"pill gold",text:"…"});out.appendChild(h("div",{},h("div",{class:"row",style:"margin-bottom:6px"},h("h3",{class:"lbl",text:title}),c),list));return {list:list,count:c}}
  if(scope==="all"||scope==="mine"){var m=sec("My notes and journal"),n=0;
    Object.keys(S.notes).forEach(function(k){if(re.test(S.notes[k].t)){re.lastIndex=0;var p=k.split(".").map(Number);n++;m.list.appendChild(h("a",{href:"#/bible/"+p[0]+"/"+p[1]+"/"+p[2],style:"flex-direction:column"},h("strong",{text:CANON[p[0]-1]+" "+p[1]+":"+p[2]}),h("div",{class:"m"},hiText(S.notes[k].t,re))))}re.lastIndex=0});
    Object.keys(S.rnotes).forEach(function(i){if(re.test(S.rnotes[i])){re.lastIndex=0;n++;m.list.appendChild(h("a",{href:"#/notes/"+i,style:"flex-direction:column"},h("strong",{text:"Reading note · "+reading(i).ref}),h("div",{class:"m"},hiText(S.rnotes[i],re))))}re.lastIndex=0});
    Object.keys(S.journal).forEach(function(i){var j=S.journal[i];if(re.test(j.a+" "+(j.q||""))){re.lastIndex=0;n++;m.list.appendChild(h("a",{href:"#/notes/"+i,style:"flex-direction:column"},h("strong",{text:"Journal · "+reading(i).ref}),h("div",{class:"m"},hiText(j.a,re))))}re.lastIndex=0});
    m.count.textContent=n;if(!n)m.list.appendChild(h("div",{class:"it note",text:"No matches"}))}
  if(scope==="all"||scope==="comm"){var cm=sec("Daily commentary"),cn=0;
    (COMM_INDEX?Promise.resolve(COMM_INDEX):loadCommIndex()).then(function(ix){var ids=Object.keys(ix.readings||{});
      return Promise.all(ids.map(function(i){return getComm(i).then(function(C){var tmp=h("div",{html:safeHTML([C.hook].concat((C.sections||[]).map(function(s){return s.html})).join(" ")+" "+(C.carry?C.carry.question:""))});
        var t=tmp.textContent;var mm=t.search(re);re.lastIndex=0;if(mm>=0){cn++;var snip=t.slice(Math.max(0,mm-80),mm+120);cm.list.appendChild(h("a",{href:"#/c/"+i,style:"flex-direction:column"},h("strong",{text:reading(Number(i)).ref}),h("div",{class:"m"},hiText("…"+snip+"…",re))))}}).catch(function(){})}))})
      .then(function(){cm.count.textContent=cn;if(!cn)cm.list.appendChild(h("div",{class:"it note",text:"No matches"}))})}
  if(window.Study&&window.Study.search)window.Study.search(q,scope,re,sec);
  if(scope==="all"||scope==="bible"){
    var trs=trPick==="ALL"?TRS.map(function(t){return t.code}):[trPick&&TRMAP[trPick]?trPick:S.settings.tr];
    var cap=trs.length>1?100:300,missing=0;
    // Search one translation after another so results appear as they are found.
    (function nextTr(ti){if(out._gen!==gen||!out.isConnected)return;if(ti>=trs.length){if(missing)out.appendChild(h("p",{class:"note",text:"Some books weren't searched because they aren't saved on this phone. Download translations under More › Offline library to search them offline."}));return}
      var tr=trs[ti],bm=sec("Scripture · "+TRMAP[tr].short),bn=0;
      var books=[];for(var b=1;b<=66;b++)if(trAvail(tr,b))books.push(b);
      var order=books.filter(function(b){return b>=40}).concat(books.filter(function(b){return b<40}));
      (function next(i){if(out._gen!==gen||!out.isConnected)return;if(i>=order.length){bm.count.textContent=bn>=cap?cap+"+":bn;if(!bn)bm.list.appendChild(h("div",{class:"it note",text:"No matches"}));nextTr(ti+1);return}
        var bk=order[i];getBook(tr,bk).then(function(B){B.forEach(function(ch,ci){ch.forEach(function(t,vi){if(bn<cap&&t&&re.test(t)){re.lastIndex=0;bn++;
          bm.list.appendChild(h("a",{href:"#/bible/"+bk+"/"+(ci+1)+"/"+(vi+1),style:"flex-direction:column",onclick:function(){if(S.settings.tr!==tr){S.settings.tr=tr;save()}}},h("strong",{text:CANON[bk-1]+" "+(ci+1)+":"+(vi+1)+(trs.length>1?" · "+TRMAP[tr].short:"")}),h("div",{class:"m"},hiText(t,re))))}re.lastIndex=0})});bm.count.textContent=bn+"…"})
          .catch(function(){missing++}).then(function(){if(bn<cap)next(i+1);else next(order.length)})})(0)})(0)}}

// ---------- More: settings, offline, backup ----------
function offlineVoiceSection(){
  var V=OfflineVoice,box=h("section",{class:"card"});
  function draw(){box.textContent="";var cur=V.installed(),cv=V.VOICES.filter(function(v){return v.id===cur})[0];
    add(box,h("h3",{text:"Offline voice"}),
      h("p",{class:"note",style:"margin:0",text:"A natural voice that runs on this phone with no connection. Unlike the phone's voice it keeps playing with the silent switch on, and it reads any translation and the commentary. One download of about 75 MB; use Wi-Fi."}));
    if(cv){
      var use=h("select",{class:"f"},h("option",{value:"offline",text:"Offline voice ("+cv.name+")"}),h("option",{value:"phone",text:"Phone's voice (Siri)"}));
      use.value=S.settings.engine==="phone"?"phone":"offline";use.onchange=function(){S.settings.engine=use.value;save()};
      add(box,h("div",{class:"note ok",text:"Downloaded: "+cv.name+", "+cv.desc+". Works offline."}),
        h("label",{class:"f"},"Listen buttons use",use),
        h("div",{class:"row"},h("button",{class:"btn small gold",onclick:function(){speakQueue([{t:"In the beginning was the Word, and the Word was with God, and the Word was God."}],"Offline voice test","offline")},text:"Play a sample"}),
          h("button",{class:"btn small plain",onclick:function(){if(!confirm("Remove the offline voice from this phone?"))return;V.remove().then(function(){S.settings.engine="";save();draw();toast("Offline voice removed.")})},text:"Remove"})),
        h("p",{class:"note",style:"margin:0",text:"Voices are public domain (Piper voices trained on LibriVox recordings). The first sentence can take a few seconds while the voice starts."}));
      return}
    var pg=h("div",{class:"prog",hidden:true},h("i",{})),msg=h("div",{class:"note"});
    var rows=V.VOICES.map(function(v){return h("div",{class:"row",style:"align-items:center;justify-content:space-between"},h("span",{},v.name,h("div",{class:"m",text:v.desc+" · about "+v.mb+" MB"})),
      h("button",{class:"btn small gold",onclick:function(){go1(v)},text:"Download"}))});
    function go1(v){box.querySelectorAll("button").forEach(function(b){b.disabled=true});pg.hidden=false;msg.textContent="Downloading "+v.name+"…";
      if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
      V.download(v.id,function(done,total){var pc=total?Math.min(100,done/(v.mb*1048576)*100):0;pg.firstChild.style.width=pc.toFixed(0)+"%";msg.textContent="Downloading "+v.name+"… "+(done/1048576).toFixed(0)+" of about "+v.mb+" MB"})
        .then(function(){S.settings.engine="offline";save();toast(v.name+" is ready.");draw()},function(e){msg.textContent="Download stopped: "+(e&&e.message||e)+". Check your connection and try again.";box.querySelectorAll("button").forEach(function(b){b.disabled=false})})}
    add(box,h("div",{class:"list"},rows),pg,msg)}
  draw();return box}
// One voiceschanged listener for the app; each More page replaces the callback (a listener
// per visit kept every old More page alive).
var onVoices=null,voicesHooked=false;
function renderMore(){
  add(app,h("h2",{style:"margin-top:16px",text:"More"}));
  // Display
  // Text size and one verse per line live in the Reading appearance card (js/appearance.js) when it is loaded.
  var look=window.Appearance&&Appearance.moreSection?Appearance.moreSection():null;if(look)add(app,look);
  var fs=h("input",{type:"range",min:"14",max:"26",value:String(S.settings.fs),style:"width:100%"});
  fs.oninput=function(){S.settings.fs=Number(fs.value);applyFont();save()};
  var lines=h("input",{type:"checkbox",checked:S.settings.lines,style:"width:22px;height:22px"});lines.onchange=function(){S.settings.lines=lines.checked;save()};
  var vsel=h("select",{class:"f"});function fillVoices(){vsel.textContent="";var cur=pickVoice();voices().forEach(function(v){vsel.appendChild(h("option",{value:v.voiceURI,text:v.name+" ("+v.lang+")"}))});if(cur)vsel.value=cur.voiceURI}
  fillVoices();onVoices=fillVoices;if(synth&&synth.addEventListener&&!voicesHooked){voicesHooked=true;synth.addEventListener("voiceschanged",function(){if(onVoices)onVoices()})}
  vsel.onchange=function(){S.settings.voice=vsel.value;save()};
  add(app,h("section",{class:"card"},h("h3",{text:look?"Listening":"Reading"}),look?null:h("label",{class:"f"},"Text size",fs),
    look?null:h("label",{class:"f",style:"flex-direction:row;align-items:center;gap:10px"},lines,"One verse per line"),
    h("label",{class:"f"},"Phone\u2019s voice (Siri)",vsel,h("span",{class:"note",text:"For a better voice: iPhone Settings › Accessibility › Spoken Content › Voices › English, then download an Enhanced or Premium voice."})),
    h("button",{class:"btn small plain",onclick:function(){primeSpeech("phone");speakQueue([{t:"In the beginning was the Word, and the Word was with God, and the Word was God."}],"Voice test","phone")},text:"Test phone\u2019s voice"})));
  // Offline voice
  if(window.OfflineVoice)add(app,offlineVoiceSection());
  // Offline library
  var lib=h("div",{class:"list"});
  add(app,h("section",{class:"card"},h("h3",{text:"Offline library"}),h("p",{class:"note",style:"margin:0",text:"Each translation is about 1–4 MB. Chapters you open are kept automatically; download a whole translation to have it all offline."}),lib,
    h("button",{class:"btn small ghost",onclick:function(){downloadAll(lib)},text:"Download every translation"})));
  TRS.forEach(function(t){var st=h("span",{class:"r",text:"…"}),pg=h("div",{class:"prog"},h("i",{}));
    var row=h("div",{class:"it",style:"flex-direction:column;gap:6px"},h("div",{style:"display:flex;justify-content:space-between;gap:8px"},h("span",{},t.name+" ("+t.year+")",h("div",{class:"m",text:t.note})),st),pg,
      h("div",{class:"row"},h("button",{class:"btn small plain",onclick:function(){downloadTr(t.code,st,pg)},text:"Download"}),h("button",{class:"btn small plain",onclick:function(){removeTr(t.code).then(function(){trStatus(t.code,st,pg)})},text:"Remove"})));
    row.dataset.code=t.code;lib.appendChild(row);trStatus(t.code,st,pg)});
  var commN=COMM_INDEX?Object.keys(COMM_INDEX.readings||{}).length:0;
  add(app,h("p",{class:"note",text:"Daily commentary: "+commN+" reading"+(commN===1?"":"s")+" published; each is kept on this phone after the app sees it online."}));
  HOOKS.more.forEach(function(f){try{add(app,f())}catch(e){console.error(e)}});
  if(window.Recorded)add(app,window.Recorded.moreSection());
  if(window.Study&&window.Study.moreSection)add(app,window.Study.moreSection());
  // Backup
  add(app,h("section",{class:"card"},h("h3",{text:"Backup and restore"}),
    h("p",{class:"note",style:"margin:0",text:"Your progress, notes, highlights and journal live only in this app's storage on this phone. iOS can clear it (for example if you delete the Home Screen app), so keep a backup file in Files or iCloud Drive."}),
    h("p",{class:"note",style:"margin:0",text:S.lastBackup?"Last backup: "+new Date(S.lastBackup).toLocaleString():"No backup yet."}),
    h("div",{class:"row"},h("button",{class:"btn gold",onclick:exportBackup,text:"Back up to a file"}),h("button",{class:"btn plain",onclick:importBackup,text:"Restore from a file"}))));
  // Progress
  add(app,h("section",{class:"card"},h("h3",{text:"Progress"}),
    h("p",{class:"note",style:"margin:0",text:"Your progress lives only on this phone. Back it up now and then, and use this if you ever need to set your place by hand."}),
    h("div",{class:"row"},h("a",{class:"btn small plain",href:"#setup=",onclick:function(e){e.preventDefault();renderSetup("")},text:"Change current reading"}))));
  // Storage + about
  var stor=h("p",{class:"note",style:"margin:0"});
  if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(function(e){stor.textContent="Using "+(e.usage/1048576).toFixed(1)+" MB on this phone."+(e.quota?" ":"")});
  if(navigator.storage&&navigator.storage.persisted)navigator.storage.persisted().then(function(p){stor.textContent+=p?" Storage is marked persistent.":""});
  add(app,h("section",{class:"card"},h("h3",{text:"About"}),stor,
    h("p",{class:"note",style:"margin:0",text:"Bible texts are public domain: "+TRS.map(function(t){return t.name+" ("+t.year+")"}).join(", ")+". Weymouth from Project Gutenberg; Brenton via eBible.org. Greek and Hebrew words and lexicons: STEPBible.org, Tyndale House Cambridge (CC BY 4.0), with Strong\u2019s dictionary via Open Scriptures. Cross-references: OpenBible.info (CC BY). Classic commentaries are public domain, from CrossWire SWORD modules and HelloAO; Chrysostom excerpts from the NEUU commentaries dataset (CC BY 4.0)."}),
    h("p",{class:"note",style:"margin:0",text:"Offline voice: Piper voices Kristin and Norman (public domain, trained on LibriVox recordings), run with ONNX Runtime Web (MIT) and piper-phonemize with eSpeak NG (GPL-3.0; source at github.com/espeak-ng/espeak-ng). Details in vendor/tts/LICENSES.md."}),
    h("p",{class:"note",style:"margin:0",text:"The ESV is not included (it is under copyright); each reading links to esv.org."}),
    h("p",{class:"note",style:"margin:0",text:"Version "+(window.APP_VERSION||"")}),
    window.WhatsNew?h("button",{class:"btn small plain",style:"align-self:flex-start",onclick:function(){WhatsNew.open()},text:"What\u2019s new"}):null))}
function applyFont(){document.documentElement.style.setProperty("--fs",S.settings.fs+"px")}
function trStatus(code,st,pg){var t=TRMAP[code],want=[];for(var b=1;b<=66;b++)if(trAvail(code,b))want.push(b);
  if(!window.caches){st.textContent="";return}
  caches.open(BIBLE_CACHE).then(function(c){return Promise.all(want.map(function(b){return c.match("data/bible/"+code+"/"+b+".json").then(function(r){return !!r})}))}).then(function(have){
    var n=have.filter(Boolean).length;st.textContent=n===want.length?"Offline ✓":n?n+" of "+want.length+" books":"Online only";$("i",pg).style.width=(n/want.length*100)+"%"})}
function downloadTr(code,st,pg){var want=[];for(var b=1;b<=66;b++)if(trAvail(code,b))want.push(b);var done=0;
  if(!window.caches){toast("Offline storage isn't available here.");return Promise.resolve()}
  if(st)st.textContent="Downloading…";
  return caches.open(BIBLE_CACHE).then(function(c){
    return want.reduce(function(p,b){return p.then(function(){var url="data/bible/"+code+"/"+b+".json";return c.match(url).then(function(hit){if(hit)return;return fetch(url).then(ok).then(function(r){return c.put(url,r)})}).then(function(){done++;if(st){st.textContent=done+" of "+want.length;$("i",pg).style.width=(done/want.length*100)+"%"}})})},Promise.resolve())})
    .then(function(){if(st)trStatus(code,st,pg)},function(){if(st)st.textContent="Stopped – check your connection"})}
function removeTr(code){if(!window.caches)return Promise.resolve();Object.keys(bookMem).forEach(function(k){if(k.indexOf(code+"/")===0)delete bookMem[k]});
  return caches.open(BIBLE_CACHE).then(function(c){return c.keys().then(function(ks){return Promise.all(ks.filter(function(r){return r.url.indexOf("/data/bible/"+code+"/")>=0}).map(function(r){return c.delete(r)}))})})}
function downloadAll(lib){lib.querySelectorAll(".it").forEach(function(row){});
  TRS.reduce(function(p,t){return p.then(function(){var row=lib.querySelector('[data-code="'+t.code+'"]');return downloadTr(t.code,row&&$(".r",row),row&&$(".prog",row))})},Promise.resolve()).then(function(){toast("All translations are saved offline.")})}
function startOfflineBasics(){
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
  var code=S.settings.tr||"BSB";setTimeout(function(){downloadTr(code,null,null);if(code!=="BSB")downloadTr("BSB",null,null)},1500)}

function backupData(){return {app:"bible-reading",kind:"backup",version:1,exported:new Date().toISOString(),data:{progress:S.progress,hl:S.hl,notes:S.notes,rnotes:S.rnotes,rnoteAt:S.rnoteAt,journal:S.journal,settings:S.settings}}}
function exportBackup(){
  var json=JSON.stringify(backupData(),null,1),name="bible-reading-backup-"+laDate()+".json";
  var file=null;try{file=new File([json],name,{type:"application/json"})}catch(e){}
  function done(){S.lastBackup=new Date().toISOString();save();toast("Backup saved.");if(route==="more"||route==="today")render()}
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file],title:name}).then(done,function(e){if(e&&e.name!=="AbortError")fallback()})}
  else fallback();
  function fallback(){var a=h("a",{href:URL.createObjectURL(new Blob([json],{type:"application/json"})),download:name});document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},2000);done()}}
// Translation codes from storage or a backup must exist in this version (the reader and search look them up).
function sanitizeSettings(){var st=S.settings;if(!TRMAP[st.tr])st.tr="BSB";st.cmp=Array.isArray(st.cmp)?st.cmp.filter(function(c){return TRMAP[c]}):[]}
function importBackup(){
  var inp=h("input",{type:"file",accept:"application/json,.json",style:"display:none"});document.body.appendChild(inp);
  inp.onchange=function(){var f=inp.files[0];inp.remove();if(!f)return;f.text().then(function(t){var x=JSON.parse(t);if(!x||x.app!=="bible-reading"||!x.data)throw new Error("not a backup");
    var d=x.data,cnt=Object.keys(d.notes||{}).length+" notes, "+Object.keys(d.hl||{}).length+" highlights, "+Object.keys(d.journal||{}).length+" journal entries";
    var how=confirm("Restore this backup from "+new Date(x.exported).toLocaleString()+"?\n\n"+cnt+(d.progress?", on reading "+(d.progress.idx+1):"")+".\n\nOK replaces what's on this phone. Cancel to merge instead (keeps both; your current progress stays).");
    if(how){S.progress=d.progress||S.progress;S.hl=d.hl||{};S.notes=d.notes||{};S.rnotes=d.rnotes||{};S.rnoteAt=d.rnoteAt||{};S.journal=d.journal||{};if(d.settings)S.settings=Object.assign(S.settings,d.settings)}
    else{["hl","notes","rnotes","rnoteAt","journal"].forEach(function(k){S[k]=Object.assign({},d[k]||{},S[k])});if(!S.progress)S.progress=d.progress}
    sanitizeSettings();save();applyFont();if(window.Appearance)Appearance.apply();toast("Backup restored.");history.replaceState(null,"","#/today");render()}).catch(function(){toast("That file isn't a backup from this app.",4000)})};
  inp.click()}

// ---------- Boot ----------
function boot(){
  app=$("#app");applyFont();
  Promise.all([fetch("data/plan.json").then(ok).then(function(r){return r.json()}),fetch("data/translations.json").then(ok).then(function(r){return r.json()})]).then(function(x){
    PLAN=x[0];TRS=x[1];TRS.forEach(function(t){TRMAP[t.code]=t});
    sanitizeSettings();
    render();loadCommIndex().then(function(){if(route==="today"||route==="past")render()});
    if(S.progress)startOfflineBasics();
  }).catch(function(err){console.error(err);app.textContent="";add(app,h("div",{class:"card",style:"margin-top:20px"},h("h2",{text:"Can't load the app's data"}),h("p",{class:"note",text:"Open the app once while online so it can save itself for offline use."})))});
  if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(function(){});
  window.addEventListener("online",function(){loadCommIndex()});
}
window.BibleApp={CANON:CANON,CHAPTERS:CHAPTERS,h:h,add:add,go:go,toast:toast,openSheet:openSheet,closeSheet:closeSheet,safeHTML:safeHTML,chapterVerses:chapterVerses,getBook:getBook,fetchCached:fetchCached,speakQueue:speakQueue,trAvail:trAvail,reading:reading,readingFor:readingFor,state:function(){return S},save:save,TRMAP:function(){return TRMAP},
  // added for feature modules
  hooks:HOOKS,render:function(){render()},plan:function(){return PLAN},translations:function(){return TRS},derive:derive,laDate:laDate,icon:icon,fmt:fmt,short:short,
  verseSheet:verseSheet,verseEl:verseEl,vkey:vkey,prevCh:prevCh,nextCh:nextCh,markComplete:markComplete,undo:undo,getComm:getComm,commentaryView:commentaryView,
  listenChoice:listenChoice,keepReadingButton:keepReadingButton,followChapter:followChapter,listenFrom:listenFrom,setReader:function(o){readerState=Object.assign({},o)},stopSpeech:stopSpeech,primeSpeech:primeSpeech,copyText:copyText,ACCENT:ACCENT,HLC:HLC,applyFont:applyFont,
  hero:hero,gauges:gauges,showCommentary:showCommentary,backupNudge:backupNudge,liveStreak:liveStreak,nice:nice,addDays:addDays,commIndex:function(){return COMM_INDEX},loadCommIndex:loadCommIndex,exportBackup:exportBackup};
document.addEventListener("DOMContentLoaded",boot);
})();
