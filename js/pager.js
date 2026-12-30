/* Pages – a full-screen reader you move through one screen at a time, like a feed.
   Routes: #/pages/<idx> (a plan reading) and #/pages/b/<canon>/<ch> (one chapter).
   Text is split into screen-sized pages measured at the current text settings, so no
   line is ever cut off. Swiping snaps page by page (CSS scroll-snap); keys and the
   mouse wheel turn pages on desktop. */
(function(){
"use strict";
var A=window.BibleApp;if(!A)return;
var h=A.h,add=A.add,CANON=A.CANON;
function St(){return A.state()}
// Extension points for other modules (e.g. js/study2.js interlinear):
//  load: fn(unit) -> Promise, run after a unit's text loads (before pagination);
//  text: fn(unit, chapter, api) -> pages [{items,nodes}] or null to use the default text pagination;
//  verse: fn(el, unit, ch, item), decorates each verse node; menu: fn(unit) -> element for the ⋯ sheet.
var HOOKS={load:[],text:null,verse:[],menu:[]};
var RANGE=/(\d)[\u2013\u2014](?=\d)/g;
function fixR(t){return String(t==null?"":t).replace(RANGE,"$1-")}
var RM=window.matchMedia?matchMedia("(prefers-reduced-motion: reduce)"):null;
function still(){return !!(RM&&RM.matches)}
function hexA(hex,a){var m=/^#?([0-9a-f]{6})$/i.exec(hex||"");if(!m)return "rgba(201,162,74,"+a+")";var n=parseInt(m[1],16);return "rgba("+(n>>16)+","+((n>>8)&255)+","+(n&255)+","+a+")"}
var SVG={
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  speaker:'<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11"/>',
  dots:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  restart:'<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
  notes:'<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8 12h8M8 16h6"/>'};
function ic(n,cls){return '<svg viewBox="0 0 24 24" aria-hidden="true"'+(cls?' class="'+cls+'"':'')+'>'+SVG[n]+'</svg>'}
var ORN='<svg class="pg-orn" viewBox="0 0 160 16" aria-hidden="true"><path d="M2 8h58M100 8h58" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity=".7"/><path d="M80 1.5l6.5 6.5-6.5 6.5-6.5-6.5z" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="80" cy="8" r="1.8" fill="currentColor"/><circle cx="66" cy="8" r="1.2" fill="currentColor"/><circle cx="94" cy="8" r="1.2" fill="currentColor"/></svg>';

// ---------- Settings: reading style, saved positions ----------
function readMode(){return St().settings.readMode==="scroll"?"scroll":"pages"}
function savePos(key,anchor){var s=St().settings,m=s.pagerPos||(s.pagerPos={});delete m[key];m[key]=anchor;
  var ks=Object.keys(m);while(ks.length>120){delete m[ks.shift()]}A.save()}
function getPos(key){var m=St().settings.pagerPos;return m&&m[key]||null}

// ---------- Where we came from (for the close button) ----------
function isPagesHash(x){return /^#\/pages(\/|$)/.test(x||"")}
var outside=isPagesHash(location.hash)?null:(location.hash||"#/today");
window.addEventListener("hashchange",function(){if(!isPagesHash(location.hash)){outside=location.hash;if(P)destroy()}});

// ---------- Units: a reading or a chapter, the pieces of the feed ----------
function planBook(canon){var PL=A.plan();if(!PL)return null;for(var i=0;i<PL.books.length;i++)if(PL.books[i].name===CANON[canon-1])return PL.books[i];return null}
function motifOf(canon){var b=planBook(canon);return b?b.motif:"scroll"}
function accentOf(canon){return A.ACCENT[motifOf(canon)]||"#c9a24a"}
function unitSpec(parts){
  if(parts[1]==="b"){var c=Number(parts[2]),ch=Number(parts[3])||1;if(!(c>=1&&c<=66))return null;ch=Math.max(1,Math.min(A.CHAPTERS[c-1],ch));return {kind:"b",canon:c,ch:ch}}
  var i=Number(parts[1]);if(parts[1]==null||parts[1]===""||isNaN(i)||i<0||i>515)return null;return {kind:"r",idx:i|0}}
function makeUnit(sp){var u={kind:sp.kind,chapters:null,comm:undefined,pages:[]};
  if(sp.kind==="r"){var r=A.reading(sp.idx);u.idx=r.idx;u.r=r;u.canon=r.canon;u.ch1=r.ch1;u.ch2=r.ch2;u.key="r"+r.idx;u.hash="#/pages/"+r.idx;u.ref=r.ref}
  else{u.canon=sp.canon;u.ch1=u.ch2=sp.ch;u.key="b"+sp.canon+"."+sp.ch;u.hash="#/pages/b/"+sp.canon+"/"+sp.ch;u.ref=CANON[sp.canon-1]+" "+sp.ch}
  u.accent=accentOf(u.canon);u.motif=u.r?u.r.motif:motifOf(u.canon);return u}
function successor(u){if(u.kind==="r")return u.idx<515?{kind:"r",idx:u.idx+1}:null;var n=A.nextCh(u.canon,u.ch1);return n?{kind:"b",canon:n[0],ch:n[1]}:null}
function codeFor(canon){var tr=St().settings.tr;return A.trAvail(tr,canon)?tr:"BSB"}
function loadUnit(u){
  u.code=codeFor(u.canon);var chs=[];for(var c=u.ch1;c<=u.ch2;c++)chs.push(c);
  var text=Promise.all(chs.map(function(c){return A.chapterVerses(u.code,u.canon,c).then(function(vs){return {ch:c,verses:vs||[]}},function(){return {ch:c,verses:null}})}))
    .then(function(list){u.chapters=list;return Promise.all(HOOKS.load.map(function(f){try{return Promise.resolve(f(u)).catch(function(){})}catch(e){return null}}))}).then(function(){return u});
  if(u.kind==="r"&&u.comm===undefined){u.commP=A.getComm(u.idx).then(function(C){u.comm=C||null;return C},function(){u.comm=null;return null})}
  return text}

// ---------- The pager ----------
var P=null;
function open(parts,q,appEl){
  var sp=unitSpec(parts);if(!sp){A.go("#/today");return}
  appEl.appendChild(h("div",{class:"pg-placeholder","aria-hidden":"true"}));
  if(P){var same=P.units.filter(function(u){return u.hash===location.hash})[0];
    if(same){refresh();if(P.cur<0||P.pages[P.cur]&&P.pages[P.cur].u!==same)gotoAnchor(same,"",false);return}
    destroy()}
  build(sp)}

function build(sp){
  var root=h("div",{class:"pager",role:"region","aria-label":"Page reader",tabindex:"-1"});
  var scroller=h("div",{class:"pg-scroller"});
  var mPage=h("section",{class:"pg pg-text pg-measure","aria-hidden":"true"}),mHead=h("div",{class:"pg-head"},"\u00a0"),mBody=h("div",{class:"pg-body"}),mFlow=h("div",{class:"pg-flow"}),mFoot=h("div",{class:"pg-foot"},"\u00a0");
  mBody.appendChild(mFlow);add(mPage,mHead,mBody,mFoot);
  var u0=makeUnit(sp);
  P={root:root,scroller:scroller,M:{page:mPage,body:mBody,flow:mFlow},units:[u0],pages:[],cur:-1,origin:outside&&!/^#\/(notes\/|word|xref|comm|c\/)/.test(outside)?outside:(P0origin||"#/today"),
    chromeOn:false,loading:false,sig:"",fontGen:0,userAt:0,resumeKey:u0.key,startUnit:u0};
  P0origin=P.origin;setReader(u0);
  buildChrome();
  add(root,scroller,mPage,P.chrome.top,P.chrome.bot,P.chrome.hair);
  document.body.appendChild(root);document.body.classList.add("pager-open");
  scroller.appendChild(h("section",{class:"pg pg-loading"},h("div",{class:"pg-spin","aria-label":"Loading"})));
  wire();
  var t0=performance.now();
  loadUnit(u0).then(function(){if(!P||P.units[0]!==u0)return;
    P.sig=sig();appendUnitPages(u0);P.lastPaginateMs=Math.round(performance.now()-t0);
    var a=getPos(u0.key);P.resumed=!!a&&!/^t:/.test(a);
    gotoAnchor(u0,a||"",false);showChrome(true,!P.resumed);
    if(u0.commP)u0.commP.then(function(){if(P&&P.units.indexOf(u0)>=0&&u0.comm&&!u0.commBuilt)rebuildUnit(u0);else if(P&&P.pendingAnchor&&P.pendingAnchor.u===u0)resolvePending()});
    try{root.focus({preventScroll:true})}catch(e){}})}
var P0origin=null;

function destroy(){if(!P)return;var p=P;P=null;
  clearTimeout(p.hideT);clearTimeout(p.saveT);if(p.mo)p.mo.disconnect();if(p.mo2)p.mo2.disconnect();if(p.ro)p.ro.disconnect();
  window.removeEventListener("resize",p.onResize);window.removeEventListener("keydown",p.onKey,true);
  if(document.fonts&&document.fonts.removeEventListener)document.fonts.removeEventListener("loadingdone",p.onFonts);
  p.root.remove();document.body.classList.remove("pager-open")}
function close(){var u=P&&curUnit();if(u&&u.kind==="b"){A.go("#/bible/"+u.canon+"/"+u.ch1);return}
  var to=P&&P.origin||"#/today";if(to===location.hash||isPagesHash(to))to="#/today";A.go(to)}

// ---------- Measurement ----------
function sig(){var f=P.M.flow,cs=getComputedStyle(f);P.M.page.className="pg pg-text pg-measure";
  return [P.scroller.clientWidth,P.scroller.clientHeight,cs.fontSize,cs.lineHeight,cs.fontFamily,cs.letterSpacing,cs.textAlign,cs.wordSpacing,document.documentElement.className,
    document.body.classList.contains("playing"),!!St().settings.lines,P.M.body.clientWidth,P.M.body.clientHeight,P.fontGen].join("|")}
function prep(type){var M=P.M;M.page.className="pg pg-"+type+" pg-measure";M.body.className="pg-body"+(St().settings.lines&&type==="text"?" lines":"");M.flow.textContent="";
  M.H=M.body.getBoundingClientRect().height;return M}
function flowH(){return P.M.flow.getBoundingClientRect().height}
function fits(){return flowH()<=P.M.H+0.5}
function words(t){var re=/\S+/g,m,a=[];while((m=re.exec(t)))a.push([m.index,m.index+m[0].length]);return a}

// One verse (or a piece of one). Pieces after the first carry no verse number.
function verseNode(u,ch,it){
  var v=it.v,k=u.canon+"."+ch+"."+v.n,s=St(),t=v._t||(v._t=fixR(v.t));
  if(it.from||it.to!=null){var w=v._w||(v._w=words(t));t=t.slice(it.from?w[it.from][0]:0,it.to!=null&&it.to<w.length?w[it.to-1][1]:t.length)}
  var el=document.createElement("span");el.className=vsClass(k,it,"");el.setAttribute("data-v",k);
  if(!it.from){var sup=document.createElement("sup");sup.textContent=v.label&&u.code!=="BSB"?v.label:v.n;el.appendChild(sup)}
  el.appendChild(document.createTextNode(t));
  if(s.notes[k]&&(it.to==null||it.to>=(v._w||words(t)).length))el.appendChild(h("i",{class:"nm",title:"Has a note"}));
  el._it=it;el._u=u;el._ch=ch;el.scrollIntoView=scrollVerseIntoView;
  HOOKS.verse.forEach(function(f){try{f(el,u,ch,it)}catch(e){}});
  return el}
// For HOOKS.text: what a custom paginator needs to measure and to build verse nodes the pager understands.
var API={prep:function(){return prep("text")},fits:function(){return fits()},flowH:function(){return flowH()},fixR:fixR,words:words,
  tag:function(el,u,ch,it){var v=it.v,k=u.canon+"."+ch+"."+v.n;el.className=vsClass(k,it,"");el.setAttribute("data-v",k);el._it=it;el._u=u;el._ch=ch;el.scrollIntoView=scrollVerseIntoView;return el},
  label:function(u,v){return v.label&&u.code!=="BSB"?v.label:v.n},verse:function(u,ch,it){return verseNode(u,ch,it)}};
function vsClass(k,it,keep){var s=St();return "vs"+(s.hl[k]?" hl-"+s.hl[k]:"")+(it.from?" cont":"")+(it.to!=null?" part":"")+keep}

function paginateText(u,chObj){
  var M=prep("text"),flow=M.flow,out=[],items=[],vs=chObj.verses,i=0,from=0,lh=parseFloat(getComputedStyle(flow).lineHeight)||30;
  function push(el){flow.appendChild(el);flow.appendChild(document.createTextNode(" "))}
  function pop(){flow.removeChild(flow.lastChild);flow.removeChild(flow.lastChild)}
  function finish(){var nodes=Array.prototype.slice.call(flow.childNodes);flow.textContent="";out.push({items:items,nodes:nodes});items=[]}
  // Most words of verse v (from word 'from') that still fit on this page; 0 if none.
  function most(v,from){var w=v._w,lo=1,hi=w.length-from-1,best=0;
    while(lo<=hi){var mid=(lo+hi)>>1,e=verseNode(u,chObj.ch,{v:v,from:from,to:from+mid});push(e);var f=fits();pop();if(f){best=mid;lo=mid+1}else hi=mid-1}
    return best}
  // Prefer ending the piece at a sentence or clause break near the bottom of the page.
  function nicer(v,from,best){var t=v._t,w=v._w,lo=Math.max(1,Math.ceil(best*.75)),k;
    for(k=best;k>=lo;k--)if(/[.!?;:][”’"')\]]*$/.test(t.slice(w[from+k-1][0],w[from+k-1][1])))return k;
    for(k=best;k>=lo;k--)if(/[,\u2013\u2014][”’"')\]]*$/.test(t.slice(w[from+k-1][0],w[from+k-1][1])))return k;
    return best}
  while(i<vs.length){var v=vs[i];if(!v.t){i++;continue}
    v._t=v._t||fixR(v.t);v._w=v._w||words(v._t);
    var it={v:v,from:from,to:null},el=verseNode(u,chObj.ch,it);push(el);
    if(fits()){items.push(it);i++;from=0;continue}
    pop();
    var left=v._w.length-from;
    if(items.length){
      // Keep the verse whole only if moving it leaves less than about two lines empty.
      if(M.H-flowH()<2*lh||left<4){finish();continue}
      var b=most(v,from);if(b>left-3)b=left-3;
      if(b<2){finish();continue}
      b=nicer(v,from,b);
      var pc={v:v,from:from,to:from+b};push(verseNode(u,chObj.ch,pc));items.push(pc);finish();from+=b;continue}
    // A verse longer than a whole page by itself.
    var b2=Math.max(1,most(v,from));if(b2<left)b2=nicer(v,from,b2);
    var part={v:v,from:from,to:from+b2};push(verseNode(u,chObj.ch,part));items.push(part);finish();from+=b2;
    if(from>=v._w.length){i++;from=0}}
  if(items.length)finish();
  return out}

// Commentary as a list of blocks; headings stay with what follows them.
function htmlBlocks(src,B){var d=h("div",{html:A.safeHTML(fixR(src))}),loose=null;
  Array.prototype.slice.call(d.childNodes).forEach(function(n){
    if(n.nodeType===1&&/^(P|UL|OL|BLOCKQUOTE)$/.test(n.tagName)){loose=null;B.push({el:n,split:true});return}
    if(n.nodeType===3&&!n.data.trim())return;
    if(!loose){loose=h("p");B.push({el:loose,split:true})}loose.appendChild(n)})}
function commBlocks(u){var C=u.comm,r=u.r,B=[];
  B.push({el:h("div",{class:"pg-cm-top"},h("div",{class:"pg-eyebrow",text:"Daily commentary"}),h("h2",{text:fixR(r.ref)}),h("div",{class:"pg-rtitle",text:r.title}))});
  if(C.finished_book)B.push({el:h("p",{class:"q",text:"You finished "+C.finished_book+"."})});
  if(C.greeting)B.push({el:h("p",{class:"hook",text:fixR(C.greeting)}),split:true});
  if(C.hook)htmlBlocks(C.hook,B);
  (C.sections||[]).forEach(function(s){B.push({el:h("h3",{text:fixR(s.h)}),head:true});htmlBlocks(s.html,B)});
  if(C.carry){B.push({el:h("h3",{text:"Carry this today"}),head:true});
    if(C.carry.quote)B.push({el:h("div",{class:"pg-pull"},"“"+fixR(C.carry.quote).replace(/^[“"]|[”"]$/g,"")+"”",h("small",{text:fixR(C.carry.ref)+" (ESV)"}))});
    if(C.carry.question){var j=St().journal[u.idx];B.push({el:h("p",{class:"q",text:fixR(C.carry.question)}),split:true});
      B.push({el:h("div",{class:"pg-jr"},j&&j.a?h("div",{class:"pg-ja",text:j.a.length>160?j.a.slice(0,157)+"…":j.a}):null,
        h("button",{class:"pg-btn ghost small","data-act":"journal",text:j&&j.a?"Edit your answer":"Write your answer"}))})}}
  if(C.book_end)B.push({el:h("p",{class:"pg-small",text:fixR(C.book_end)}),split:true});
  (C.doorways||[]).forEach(function(dw){B.push({el:h("h3",{text:"Another doorway · "+A.short(dw.date)}),head:true});htmlBlocks(dw.html,B)});
  B.push({el:h("p",{class:"pg-small",text:"Commentary refers to the ESV."+(C.date?" Published "+A.short(C.date)+".":"")})});
  B.forEach(function(b,i){b.i=i});return B}
function wordPoints(el){var tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),pts=[],n;while((n=tw.nextNode())){var re=/\S+/g,m;while((m=re.exec(n.data)))pts.push([n,m.index+m[0].length])}return pts}
function splitEl(el,pt){var r=document.createRange();r.setStart(el,0);r.setEnd(pt[0],pt[1]);var a=el.cloneNode(false);a.appendChild(r.cloneContents());
  r=document.createRange();r.setStart(pt[0],pt[1]);r.setEnd(el,el.childNodes.length);var b=el.cloneNode(false);b.appendChild(r.cloneContents());b.classList.add("cont");return [a,b]}
function paginateBlocks(blocks){
  var M=prep("comm"),flow=M.flow,out=[],cur=[],q=blocks.slice(),lh=parseFloat(getComputedStyle(flow).lineHeight)||28;
  function finish(){var nodes=Array.prototype.slice.call(flow.childNodes);flow.textContent="";out.push({blocks:cur,nodes:nodes});cur=[]}
  while(q.length){var b=q.shift();flow.appendChild(b.el);
    if(fits()){cur.push(b);continue}
    flow.removeChild(b.el);
    var room=M.H-flowH();
    if(b.split&&(!cur.length||room>=2.2*lh)){var pts=wordPoints(b.el),lo=1,hi=pts.length-2,best=0,pair=null;
      while(lo<=hi){var mid=(lo+hi)>>1,pr=splitEl(b.el,pts[mid-1]);flow.appendChild(pr[0]);var f=fits();flow.removeChild(pr[0]);if(f){best=mid;pair=pr;lo=mid+1}else hi=mid-1}
      if(pair&&(best>=6||!cur.length)){flow.appendChild(pair[0]);cur.push({el:pair[0],i:b.i});finish();q.unshift({el:pair[1],split:true,i:b.i,cont:true});continue}}
    if(!cur.length){flow.appendChild(b.el);cur.push(b);finish();continue}
    q.unshift(b);
    var last=cur[cur.length-1];if(last.head&&cur.length>1){cur.pop();flow.removeChild(last.el);q.unshift(last)}
    finish()}
  if(cur.length)finish();
  return out}

// ---------- Building pages ----------
function pageEl(type,u,label){var el=h("section",{class:"pg pg-"+type,"aria-label":label,style:"--acc:"+u.accent+";--acc-soft:"+hexA(u.accent,.16)});el._u=u;return el}
function textPage(u,ch,pg,n,total){var el=pageEl("text",u,"Page "+n+" of "+total+", "+CANON[u.canon-1]+" "+ch);
  var flow=h("div",{class:"pg-flow"});pg.nodes.forEach(function(x){flow.appendChild(x)});
  add(el,h("div",{class:"pg-head","aria-hidden":"true",text:CANON[u.canon-1]+" "+ch}),h("div",{class:"pg-body"+(St().settings.lines?" lines":"")},flow),h("div",{class:"pg-foot","aria-hidden":"true",text:n+" / "+total}));return el}
function titlePage(u,ch,first){var cover=first&&u.kind==="r",r=u.r,el=pageEl("title"+(cover?" pg-cover":""),u,CANON[u.canon-1]+" chapter "+ch);
  var b=planBook(u.canon);
  if(cover)el.appendChild(h("div",{class:"pg-art","aria-hidden":"true"},h("canvas",{}),h("div",{class:"pg-fade"})));
  var tc=h("div",{class:"pg-tc"});
  if(cover)add(tc,h("div",{class:"pg-eyebrow",text:"Reading "+(u.idx+1)+" of 516"+(St().progress&&St().progress.idx===u.idx?" · today":"")}));
  else if(u.kind==="b"&&ch===1&&b)add(tc,h("div",{class:"pg-eyebrow",text:b.tag||""}));
  add(tc,h("div",{class:"pg-book",text:CANON[u.canon-1]}),h("div",{class:"pg-ornw",html:ORN}),h("div",{class:"pg-chn",text:String(ch)}));
  if(cover){add(tc,h("div",{class:"pg-rtitle",text:r.title}),h("div",{class:"pg-meta",text:(u.ch2>u.ch1?fixR(r.ref)+" · ":"")+"About "+r.minutes+" minutes"}))}
  else add(tc,h("div",{class:"pg-meta",text:"Chapter "+ch+" of "+A.CHAPTERS[u.canon-1]}));
  el.appendChild(tc);
  if(P.pages.length===0&&!P.hintDone&&ch===u.ch1)el.appendChild(h("div",{class:"pg-hint","aria-hidden":"true",html:ic("up")+"<span>Swipe up to read</span>"}));
  return el}
function logFor(idx){var p=St().progress;if(!p||!p.log)return null;for(var i=p.log.length-1;i>=0;i--)if(p.log[i].idx===idx)return p.log[i];return null}
function endPage(u){var p=St().progress,r=u.r,el=pageEl("card pg-end",u,"End of "+fixR(r.ref));
  var state,isCur=p&&p.idx===u.idx,done=p&&u.idx<p.idx,lg=done?logFor(u.idx):null,lastLog=p&&p.log&&p.log[p.log.length-1];
  if(isCur)state=h("div",{class:"pg-actions"},h("button",{class:"pg-btn gold big","data-act":"complete",html:ic("check")+"<span>Mark complete</span>"}));
  else if(done)state=h("div",{class:"pg-actions"},h("div",{class:"pg-done",html:ic("check")+"<span>"+(lg&&lg.date?"Completed "+A.short(lg.date):"Completed")+"</span>"}),
    lastLog&&lastLog.idx===u.idx?h("button",{class:"pg-btn plain small","data-act":"undo",text:"Undo"}):null);
  else state=h("div",{class:"pg-actions"},h("p",{class:"pg-meta",text:p?"This reading is ahead of your plan. You're on reading "+(p.idx+1)+".":""}));
  add(el,h("div",{class:"pg-cc"},h("div",{class:"pg-ornw",html:ORN}),h("div",{class:"pg-eyebrow",text:"End of reading "+(u.idx+1)}),h("h2",{text:fixR(r.ref)}),h("div",{class:"pg-rtitle",text:r.title}),state,
    h("div",{class:"pg-row"},h("button",{class:"pg-btn plain","data-act":"listen",html:ic("speaker")+"<span>Listen</span>"}),h("button",{class:"pg-btn plain","data-act":"notes",html:ic("notes")+"<span>Notes</span>"})),
    h("div",{class:"pg-hint2",html:ic("up")+"<span>"+(u.comm?"Swipe up for the commentary":u.idx<515?"Swipe up for what's next":"")+"</span>"})));
  return el}
function nextPage(u){var nr=A.reading(u.idx+1),p=St().progress,today=A.laDate(),lastLog=p&&p.log&&p.log[p.log.length-1],ahead=p&&p.idx===nr.idx&&lastLog&&lastLog.date===today;
  var el=pageEl("card pg-next",{accent:A.ACCENT[nr.motif]||"#c9a24a"},"Up next: "+fixR(nr.ref));el._u=u;
  add(el,h("div",{class:"pg-cc"},
    ahead?h("div",{class:"pg-tag",text:"Get ahead · tomorrow's reading"}):h("div",{class:"pg-eyebrow",text:"Up next · reading "+(nr.idx+1)+" of 516"}),
    h("h2",{text:fixR(nr.ref)}),h("div",{class:"pg-rtitle",text:nr.title}),h("div",{class:"pg-meta",text:"About "+A.fmt(nr.words)+" words · roughly "+nr.minutes+" minutes"}),
    h("div",{class:"pg-hint2 big",html:ic("up")+"<span>Keep swiping to begin</span>"}),
    h("button",{class:"pg-btn plain small","data-act":"close",text:"I'm done for now"})));
  return el}
function emptyText(u,ch,msg){var el=pageEl("card",u,CANON[u.canon-1]+" "+ch);add(el,h("div",{class:"pg-cc"},h("div",{class:"pg-eyebrow",text:CANON[u.canon-1]+" "+ch}),h("p",{class:"pg-meta",text:msg})));return el}

function paginateUnit(u){var pages=[];
  function P1(el,type,anchor,extra){var o={el:el,u:u,type:type,anchor:anchor};for(var k in extra)o[k]=extra[k];pages.push(o)}
  var textCount=0,built=[];
  u.chapters.forEach(function(c){
    if(!c.verses||!c.verses.some(function(v){return v.t})){built.push({c:c,pgs:null});return}
    var pgs=null;if(HOOKS.text){try{pgs=HOOKS.text(u,c,API)}catch(e){console.error(e);pgs=null}}if(!pgs)pgs=paginateText(u,c);textCount+=pgs.length;built.push({c:c,pgs:pgs})});
  var n=0;
  built.forEach(function(b,ci){var ch=b.c.ch;
    P1(titlePage(u,ch,ci===0),"title","t:"+ch);
    if(!b.pgs){P1(emptyText(u,ch,b.c.verses===null?"This chapter isn't saved on this phone yet and you're offline. Download translations under More › Offline library.":b.c.verses.length?"This chapter's text is missing from the app's copy of this translation. Tap the page, then the translation name at the top, to choose another.":"This chapter isn't in this translation."),"text","v:"+u.canon+"."+ch+".1",{ch:ch,items:[]});return}
    b.pgs.forEach(function(pg){n++;var it=pg.items[0];var w=0;pg.items.forEach(function(x){var ww=x.v._w||(x.v._w=words(x.v._t||fixR(x.v.t)));w+=(x.to==null?ww.length:x.to)-x.from});
      P1(textPage(u,ch,pg,n,textCount),"text","v:"+u.canon+"."+ch+"."+it.v.n+(it.from?"@"+it.from:""),{ch:ch,items:pg.items,tn:n,tt:textCount,words:w})})});
  u.commBuilt=!!u.comm;
  if(u.kind==="r"){P1(endPage(u),"end","end");
    if(u.comm){var cps=paginateBlocks(commBlocks(u));cps.forEach(function(pg,i){var el=pageEl("comm",u,"Commentary, page "+(i+1)+" of "+cps.length);
      var flow=h("div",{class:"pg-flow"});pg.nodes.forEach(function(x){flow.appendChild(x)});
      add(el,h("div",{class:"pg-head","aria-hidden":"true",text:"Commentary · "+fixR(u.r.ref)}),h("div",{class:"pg-body"},flow),h("div",{class:"pg-foot","aria-hidden":"true",text:(i+1)+" / "+cps.length}));
      P1(el,"comm","cm:"+(pg.blocks[0]?pg.blocks[0].i:0)+(pg.blocks[0]&&pg.blocks[0].cont?"+":""),{cn:i+1,ct:cps.length,b0:pg.blocks[0]?pg.blocks[0].i:0})})}
    if(u.idx<515)P1(nextPage(u),"next","next")}
  P.M.flow.textContent="";
  return pages}

function reindex(){P.pages=[];P.units.forEach(function(u){u.pages.forEach(function(p){p.i=P.pages.length;P.pages.push(p)})})}
function appendUnitPages(u){var ld=P.scroller.querySelector(".pg-loading");if(ld)ld.remove();
  u.pages=paginateUnit(u);var fr=document.createDocumentFragment();u.pages.forEach(function(p){fr.appendChild(p.el)});P.scroller.appendChild(fr);reindex()}
function curAnchor(){var p=P.pages[P.cur];return p?{u:p.u,a:p.anchor}:null}
function rebuildUnit(u){var a=curAnchor();var old=u.pages,ref=old.length?old[0].el:null;
  u.pages=paginateUnit(u);var fr=document.createDocumentFragment();u.pages.forEach(function(p){fr.appendChild(p.el)});
  if(ref)P.scroller.insertBefore(fr,ref);else P.scroller.appendChild(fr);old.forEach(function(p){p.el.remove()});reindex();
  if(P.pendingAnchor&&P.pendingAnchor.u===u)resolvePending();else if(a)gotoAnchor(a.u,a.a,false,true)}
// Re-measure everything (text size, theme, rotation), staying on the same verse.
function typing(){var a=document.activeElement;return !!a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&a.type!=="range"&&a.type!=="checkbox"}
function relayout(force){if(!P||!P.units[0].pages.length&&!P.units[0].chapters)return;
  // The on-screen keyboard resizes the window; wait until typing ends.
  if(typing()&&!force){if(!P.waitBlur){P.waitBlur=true;document.addEventListener("focusout",function f(){document.removeEventListener("focusout",f);if(P){P.waitBlur=false;setTimeout(function(){relayout()},350)}})}return}
  var s=sig();if(!force&&s===P.sig)return;P.sig=s;quiet();
  // Repeated re-measures (rotate and back) return to the verse the reader was on, not a drifting page start.
  var a=P.sticky||curAnchor(),t0=performance.now();
  P.units.forEach(function(u){if(u.chapters)u.pages=paginateUnit(u)});
  P.scroller.textContent="";var fr=document.createDocumentFragment();P.units.forEach(function(u){u.pages.forEach(function(p){fr.appendChild(p.el)})});P.scroller.appendChild(fr);reindex();
  P.lastPaginateMs=Math.round(performance.now()-t0);
  P.relaying=true;if(a)gotoAnchor(a.u,a.a,false,true);else update();P.relaying=false;P.sticky=a}
function refresh(){relayout(true)}
function quiet(){var R=P.root;R.classList.add("noanim");clearTimeout(P.qT);P.qT=setTimeout(function(){R.classList.remove("noanim")},120)}

// Find the page for a saved anchor ("v:40.5.21", "t:5", "end", "cm:4", "next").
function findAnchor(u,a){var ps=u.pages;if(!ps.length)return null;if(!a)return ps[0];
  var exact=ps.filter(function(p){return p.anchor===a})[0];if(exact)return exact;
  var m=/^v:(\d+)\.(\d+)\.(\d+)(?:@(\d+))?$/.exec(a);
  if(m){var ch=+m[2],vn=+m[3],wf=+(m[4]||0),best=null;
    ps.forEach(function(p){if(p.type!=="text"||p.ch!==ch)return;p.items.forEach(function(it){if(it.v.n<vn||(it.v.n===vn&&it.from<=wf))best=p})});
    return best||ps.filter(function(p){return p.type==="title"&&p.anchor==="t:"+ch})[0]||ps[0]}
  m=/^cm:(\d+)/.exec(a);
  if(m){if(!u.comm)return u.comm===undefined?"wait":ps.filter(function(p){return p.type==="end"})[0];var n=+m[1],b=null;ps.forEach(function(p){if(p.type==="comm"&&p.b0<=n)b=p});return b}
  if(a==="next"&&u.kind==="r"&&u.comm===undefined)return "wait";
  return ps.filter(function(p){return p.type==="end"})[0]||ps[0]}
function gotoAnchor(u,a,smooth,keepChrome){var p=findAnchor(u,a);
  if(p==="wait"){P.pendingAnchor={u:u,a:a};p=u.pages.filter(function(x){return x.type==="end"})[0]||u.pages[0]}else P.pendingAnchor=null;
  if(p)goPage(p.i,smooth);if(!keepChrome)update()}
function resolvePending(){var pa=P.pendingAnchor;P.pendingAnchor=null;if(pa)gotoAnchor(pa.u,pa.a,false,true)}
function goPage(i,smooth){if(!P)return;i=Math.max(0,Math.min(P.pages.length-1,i));var top=i*P.scroller.clientHeight;
  P.prog=Date.now();
  if(smooth&&!still())P.scroller.scrollTo({top:top,behavior:"smooth"});else P.scroller.scrollTop=top;
  if(!smooth||still()){P.cur=-2;onScroll()}}

// ---------- Scrolling and page changes ----------
var raf=0;
function onScroll(){raf=0;if(!P)return;var ph=P.scroller.clientHeight||1,i=Math.round(P.scroller.scrollTop/ph);i=Math.max(0,Math.min(P.pages.length-1,i));
  if(i!==P.cur){P.cur=i;pageChanged()}
  clearTimeout(P.saveT);P.saveT=setTimeout(settled,350)}
function pageChanged(){var p=P.pages[P.cur];if(!p)return;if(!P.relaying)P.sticky=null;
  P.pages.forEach(function(x,j){if(Math.abs(j-P.cur)<=1)x.el.classList.toggle("on",j===P.cur);else if(x.el.classList.contains("on"))x.el.classList.remove("on")});
  if(P.cur>0&&!P.hintDone){P.hintDone=true;P.root.querySelectorAll(".pg-hint").forEach(function(e){e.remove()})}
  var u=p.type==="next"?p.u:p.u;
  if(u!==P.curUnit){P.curUnit=u;setReader(u);if(u.kind==="b"){St().settings.lastBible=[u.canon,u.ch1]}if(location.hash!==u.hash){try{history.replaceState(null,"",u.hash)}catch(e){}}
    document.documentElement.style.setProperty("--accent",u.accent)}
  if(p.el.querySelector(".pg-art canvas")&&window.Scene&&P.sceneEl!==p.el){P.sceneEl=p.el;try{Scene.attach(p.el.querySelector(".pg-art canvas"),u.motif)}catch(e){}}
  update();maybeLoadMore()}
function settled(){if(!P)return;var p=P.pages[P.cur];if(!p)return;savePos(p.u.key,p.anchor)}
function maybeLoadMore(){if(P.loading)return;var last=P.units[P.units.length-1];if(P.cur<P.pages.length-3)return;
  var sp=successor(last);if(!sp)return;var u=makeUnit(sp),me=P;P.loading=true;
  // A pager closed (and maybe another opened) while this loaded must not receive it.
  loadUnit(u).then(function(){if(P!==me)return;P.loading=false;P.units.push(u);appendUnitPages(u);update();
    if(u.commP)u.commP.then(function(){if(P&&P.units.indexOf(u)>=0&&u.comm&&!u.commBuilt)rebuildUnit(u)})},function(){if(P===me)P.loading=false})}

// ---------- Chrome ----------
function buildChrome(){
  var ttl=h("button",{class:"pg-ttl","data-act":"tr","aria-label":"Change translation"},h("b",{class:"pg-ref"}),h("span",{class:"pg-tr"}));
  var top=h("div",{class:"pg-top pg-ui"},
    h("button",{class:"pg-ic","data-act":"close","aria-label":"Close",html:ic("close")}),ttl,
    h("button",{class:"pg-ic","data-act":"listen","aria-label":"Listen",html:ic("speaker")}),
    h("button",{class:"pg-ic pg-aa","data-act":"aa","aria-label":"Text size and colours",html:'<span aria-hidden="true">A<small>a</small></span>'}),
    h("button",{class:"pg-ic","data-act":"menu","aria-label":"More options",html:ic("dots")}));
  var bot=h("div",{class:"pg-bot pg-ui"},
    h("div",{class:"pg-brow"},h("span",{class:"pg-pos"}),h("button",{class:"pg-chip","data-act":"restart",html:ic("restart")+"<span>Start from the beginning</span>"}),h("span",{class:"pg-left"})),
    h("div",{class:"pg-prog"},h("i",{})));
  var hair=h("div",{class:"pg-hair","aria-hidden":"true"},h("i",{}));
  P.chrome={top:top,bot:bot,hair:hair}}
function showChrome(auto,topOnly){if(!P)return;P.chromeOn=true;P.root.classList.add("chrome");P.root.classList.toggle("chrome-top",!!topOnly);clearTimeout(P.hideT);P.hideT=setTimeout(function(){if(P&&!document.querySelector(".sheet"))hideChrome();else if(P)showChrome()},auto?3200:4500)}
function hideChrome(){if(!P)return;P.chromeOn=false;P.root.classList.remove("chrome","chrome-top");clearTimeout(P.hideT)}
function update(){if(!P)return;var p=P.pages[P.cur],c=P.chrome;if(!p)return;var u=p.u;
  c.top.querySelector(".pg-ref").textContent=fixR(u.ref);c.top.querySelector(".pg-tr").textContent=(A.TRMAP()[u.code]||{}).short||u.code;
  var pos="",left="",frac=0,tp=u.pages.filter(function(x){return x.type==="text"});
  if(p.type==="text"&&p.tt){pos="Page "+p.tn+" of "+p.tt;var rest=0;tp.forEach(function(x){if(x.tn>p.tn)rest+=x.words||0});var m=Math.round(rest/200);left=m<1?"Almost done":m+" min left";frac=p.tn/p.tt}
  else if(p.type==="title"){pos=CANON[u.canon-1]+" "+p.anchor.slice(2);frac=tp.length?(tp.filter(function(x){return x.ch<+p.anchor.slice(2)}).length/tp.length):0}
  else if(p.type==="comm"){pos="Commentary "+p.cn+" of "+p.ct;frac=1;left=""}
  else if(p.type==="end"){pos="End of reading";frac=1}
  else if(p.type==="next"){pos="Up next";frac=1}
  c.bot.querySelector(".pg-pos").textContent=pos;c.bot.querySelector(".pg-left").textContent=left;
  var pct=(Math.max(0,Math.min(1,frac))*100).toFixed(1)+"%";c.bot.querySelector(".pg-prog i").style.width=pct;c.hair.querySelector("i").style.width=pct;
  c.bot.querySelector(".pg-chip").hidden=!(p.i>u.pages[0].i);
  P.root.style.setProperty("--acc",u.accent)}

// ---------- Actions ----------
function curUnit(){var p=P&&P.pages[P.cur];return p?p.u:P&&P.units[0]}
function setReader(u){if(A.setReader)A.setReader({canon:u.canon,ch:u.ch1,ch2:u.ch2,reading:u.kind==="r"?u.idx:null})}
function act(name,btn){var u=curUnit();if(!u)return;
  if(name==="close")return close();
  if(name==="listen"){setReader(u);A.listenChoice(null);return}
  if(name==="complete"){P.afterComplete=true;A.markComplete();return}
  if(name==="undo"){A.undo();return}
  if(name==="notes"){A.go("#/notes/"+u.idx);return}
  if(name==="restart"){gotoAnchor(u,"",true,true);showChrome();return}
  if(name==="journal")return journalSheet(u);
  if(name==="tr")return u.kind==="b"?navSheet(u):trSheet();
  if(name==="aa"){if(window.Appearance&&Appearance.openPanel){Appearance.openPanel(function(){setTimeout(function(){relayout()},30)})}else textSheet();return}
  if(name==="menu")return menuSheet(u)}
function scrollHash(u){return u.kind==="r"?"#/read/"+u.idx:"#/bible/"+u.canon+"/"+u.ch1}
function styleSwitch(key,onPick){key=key||"readMode";var cur=St().settings[key]==="scroll"?"scroll":key==="bibleMode"&&St().settings[key]!=="pages"?"scroll":"pages";
  var row=h("div",{class:"pg-seg",role:"radiogroup","aria-label":"Reading style"});
  [["pages","Pages","Full screen, swipe page by page"],["scroll","Scroll","One long page"]].forEach(function(o){
    var b=h("button",{role:"radio","aria-checked":String(cur===o[0]),class:cur===o[0]?"on":"",onclick:function(){St().settings[key]=o[0];A.save();row.querySelectorAll("button").forEach(function(x){var on=x===b;x.className=on?"on":"";x.setAttribute("aria-checked",String(on))});if(onPick)onPick(o[0])}},h("b",{text:o[1]}),h("small",{text:o[2]}));row.appendChild(b)});
  return row}
function menuSheet(u){
  A.openSheet(h("h3",{text:fixR(u.ref)}),
    h("div",{class:"pg-menu"},
      h("button",{class:"btn plain",onclick:function(){A.closeSheet();gotoAnchor(u,"",false,true)},html:ic("restart","pg-mi")+" Start from the beginning"}),
      h("a",{class:"btn plain",href:scrollHash(u),onclick:function(){A.closeSheet()},text:"Scroll view"}),
      u.kind==="r"?h("a",{class:"btn plain",href:"#/c/"+u.idx,text:"Commentary page"}):null,
      u.kind==="r"?h("a",{class:"btn plain",href:"#/notes/"+u.idx,text:"Notes for this reading"}):null),
    HOOKS.menu.map(function(f){try{return f(u)}catch(e){return null}}),
    h("div",{class:"lbl",text:u.kind==="r"?"Reading style for the Read button":"Reading style for the Bible tab"}),styleSwitch(u.kind==="r"?"readMode":"bibleMode",function(v){
      // Choosing a style here applies it now: Scroll leaves the pager for the scroll view.
      if(v==="scroll"){A.closeSheet();A.go(scrollHash(u))}else{A.closeSheet();A.toast("Pages it is. This reader opens from now on.")}}),
    h("p",{class:"note",style:"margin:0",text:"Tip: tap the page to show or hide these controls. Press and hold a verse to highlight it or add a note."}))}
// Jump to any book and chapter, and switch translation (Bible-tab chapters).
function navSheet(u){var body=h("div",{class:"pg-nav"});
  var trs=h("div",{class:"pg-trs",role:"group","aria-label":"Translation"});
  A.translations().forEach(function(t){var okT=A.trAvail(t.code,u.canon);trs.appendChild(h("button",{class:"pg-trc"+(t.code===u.code?" on":""),disabled:!okT,"aria-pressed":String(t.code===u.code),
    onclick:function(){A.closeSheet();setTr(t.code)},text:t.short}))});
  function books(){body.textContent="";
    [["Old Testament",1,39],["New Testament",40,66]].forEach(function(g){var grid=h("div",{class:"pg-grid books"});
      for(var b=g[1];b<=g[2];b++)(function(b){grid.appendChild(h("button",{class:b===u.canon?"on":"",onclick:function(){chapters(b)},text:CANON[b-1]}))})(b);
      add(body,h("div",{class:"lbl",text:g[0]}),grid)})}
  function chapters(b){body.textContent="";var grid=h("div",{class:"pg-grid chs"});
    for(var c=1;c<=A.CHAPTERS[b-1];c++)(function(c){grid.appendChild(h("button",{class:b===u.canon&&c===u.ch1?"on":"",onclick:function(){A.closeSheet();A.go("#/pages/b/"+b+"/"+c)},text:String(c)}))})(c);
    add(body,h("div",{class:"row",style:"justify-content:space-between"},h("div",{class:"lbl",text:CANON[b-1]}),h("button",{class:"linkbtn",onclick:books,text:"‹ All books"})),grid);
    if(A.CHAPTERS[b-1]===1){A.closeSheet();A.go("#/pages/b/"+b+"/1")}}
  chapters(u.canon);
  A.openSheet(h("h3",{text:"Go to"}),h("div",{class:"lbl",text:"Translation"}),trs,body)}
function trSheet(){var u=curUnit(),list=h("div",{class:"list"});
  A.translations().forEach(function(t){var okT=A.trAvail(t.code,u.canon),on=t.code===u.code;
    list.appendChild(h("button",{class:"it pg-tri"+(on?" on":""),disabled:!okT,onclick:function(){A.closeSheet();setTr(t.code)}},h("span",{},t.name,h("div",{class:"m",text:okT?t.year:"Not available for "+CANON[u.canon-1]})),h("span",{class:"r",text:on?"✓":t.short})))});
  A.openSheet(h("h3",{text:"Translation"}),list)}
function setTr(code){St().settings.tr=code;A.save();var a=curAnchor(),me=P;
  Promise.all(P.units.map(function(u){var c0=u.code;u.code=codeFor(u.canon);return u.code===c0?null:loadUnit(u)})).then(function(){if(P!==me)return;
    P.units.forEach(function(u){u.pages=paginateUnit(u)});P.scroller.textContent="";P.units.forEach(function(u){u.pages.forEach(function(p){P.scroller.appendChild(p.el)})});reindex();
    if(a)gotoAnchor(a.u,a.a,false,true);update()})}
function textSheet(){var s=St().settings;
  var fs=h("input",{type:"range",min:"14",max:"30",step:"1",value:String(s.fs||18),"aria-label":"Text size",style:"width:100%"}),t=null;
  fs.oninput=function(){s.fs=Number(fs.value);A.applyFont();A.save();clearTimeout(t);t=setTimeout(function(){relayout()},120)};
  var ln=h("input",{type:"checkbox",checked:!!s.lines,style:"width:22px;height:22px"});ln.onchange=function(){s.lines=ln.checked;A.save();relayout(true)};
  A.openSheet(h("h3",{text:"Text"}),h("label",{class:"f"},"Text size",fs),h("label",{class:"f",style:"flex-direction:row;align-items:center;gap:10px"},ln,"One verse per line"),
    h("div",{class:"lbl",text:"Reading style"}),styleSwitch())}
function journalSheet(u){var C=u.comm,q=C&&C.carry&&C.carry.question||"",j=St().journal[u.idx]||{};
  var ta=h("textarea",{placeholder:"Your answer – kept only on this phone","aria-label":"Journal entry"});ta.value=j.a||"";
  A.openSheet(h("h3",{text:"Carry this today"}),h("p",{style:"margin:0;color:var(--pale)",text:fixR(q)}),ta,
    h("div",{class:"row"},h("button",{class:"btn gold small",onclick:function(){var a=ta.value.trim(),J=St().journal;if(!a)delete J[u.idx];else{var e=J[u.idx]||{date:A.laDate()};e.q=q;e.a=a;e.edited=new Date().toISOString();J[u.idx]=e}A.save();A.closeSheet();rebuildUnit(u)},text:"Save"}),
      h("button",{class:"btn plain small",onclick:A.closeSheet,text:"Cancel"})));
  setTimeout(function(){ta.focus()},60)}

// Long-press a verse for the verse menu.
function openVerse(el){var k=el.getAttribute("data-v").split(".").map(Number),u=el._u||curUnit();if(!u||!u.chapters)return;
  var c=u.chapters.filter(function(x){return x.ch===k[1]})[0],v=c&&c.verses&&c.verses.filter(function(x){return x.n===k[2]})[0];if(!v)return;
  setReader(u);hideChrome();A.verseSheet(k[0],k[1],v,u.code,el)}
// The speech code scrolls the speaking verse into view; turn to its page instead.
function scrollVerseIntoView(){if(!P)return;var pg=this.closest(".pg");if(!pg)return;var p=P.pages.filter(function(x){return x.el===pg})[0];
  if(!p||p.i===P.cur)return;if(Date.now()-P.userAt<5000)return;goPage(p.i,true)}
// Keep every piece of a split verse in step (highlight colour, speaking).
function syncVerse(el){var k=el.getAttribute("data-v");if(!k||!el._it)return;
  var parts=P.scroller.querySelectorAll('[data-v="'+k+'"]'),speaking=el.classList.contains("speaking");
  for(var i=0;i<parts.length;i++){var e=parts[i],want=vsClass(k,e._it||{},(e.classList.contains("sel")?" sel":"")+(speaking?" speaking":""));if(e.className!==want)e.className=want}}

function wire(){var R=P.root,sc=P.scroller,lp=null,lpFired=false;
  sc.addEventListener("scroll",function(){if(!raf)raf=requestAnimationFrame(onScroll);if(lp){clearTimeout(lp.t);lp=null}},{passive:true});
  ["touchmove","wheel"].forEach(function(ev){sc.addEventListener(ev,function(){P&&(P.userAt=Date.now())},{passive:true})});
  R.addEventListener("click",function(e){if(!P)return;
    if(lpFired){lpFired=false;e.preventDefault();e.stopPropagation();return}
    var b=e.target.closest("[data-act]");if(b){e.preventDefault();act(b.getAttribute("data-act"),b);if(P&&b.closest(".pg-ui"))showChrome();return}
    if(e.target.closest("a,button,input,textarea,select,label,.pg-ui"))return;
    if(P.chromeOn)hideChrome();else showChrome()});
  R.addEventListener("pointerdown",function(e){if(e.button>0)return;var v=e.target.closest(".pg [data-v]");if(!v)return;
    lp={x:e.clientX,y:e.clientY,t:setTimeout(function(){lp=null;lpFired=true;setTimeout(function(){lpFired=false},800);if(navigator.vibrate)try{navigator.vibrate(8)}catch(x){}openVerse(v)},450)}});
  R.addEventListener("pointermove",function(e){if(lp&&(Math.abs(e.clientX-lp.x)>10||Math.abs(e.clientY-lp.y)>10)){clearTimeout(lp.t);lp=null}});
  ["pointerup","pointercancel","pointerleave"].forEach(function(ev){R.addEventListener(ev,function(){if(lp){clearTimeout(lp.t);lp=null}})});
  R.addEventListener("contextmenu",function(e){var v=e.target.closest(".pg [data-v]");if(v){e.preventDefault();if(!lpFired)openVerse(v)}else if(e.target.closest(".pg"))e.preventDefault()});
  var wAcc=0,wLast=0,wLock=false;
  sc.addEventListener("wheel",function(e){if(e.ctrlKey||!P)return;e.preventDefault();var now=Date.now();if(now-wLast>220){wAcc=0;wLock=false}wLast=now;if(wLock)return;
    wAcc+=e.deltaY*(e.deltaMode===1?30:1);if(Math.abs(wAcc)>=40){goPage(P.cur+(wAcc>0?1:-1),true);wLock=true;wAcc=0}},{passive:false});
  P.onKey=function(e){if(!P||document.querySelector(".sheet")||e.metaKey||e.ctrlKey||e.altKey)return;var t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;
    var k=e.key,d=0;if(k==="ArrowDown"||k==="PageDown"||(k===" "&&!e.shiftKey)||k==="j")d=1;else if(k==="ArrowUp"||k==="PageUp"||(k===" "&&e.shiftKey)||k==="k")d=-1;
    else if(k==="Home"){e.preventDefault();goPage(curUnit().pages[0].i,true);return}else if(k==="End"){e.preventDefault();goPage(P.pages.length-1,true);return}
    else if(k==="Escape"){e.preventDefault();if(P.chromeOn)hideChrome();else close();return}
    if(d&&!(t&&t.closest&&t.closest("button")&&k===" ")){e.preventDefault();P.userAt=Date.now();goPage(P.cur+d,true)}};
  window.addEventListener("keydown",P.onKey,true);
  var rt=null;P.onResize=function(){clearTimeout(rt);rt=setTimeout(function(){relayout()},160)};window.addEventListener("resize",P.onResize);
  if(window.ResizeObserver){P.ro=new ResizeObserver(P.onResize);P.ro.observe(R)}
  P.onFonts=function(){if(P){P.fontGen++;P.onResize()}};if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener("loadingdone",P.onFonts);
  // Appearance changes (vars on <html>, theme class, the player bar on <body>) re-measure.
  P.mo=new MutationObserver(function(){P&&P.onResize()});
  P.mo.observe(document.documentElement,{attributes:true,attributeFilter:["style","class"]});P.mo.observe(document.body,{attributes:true,attributeFilter:["class"]});
  P.mo2=new MutationObserver(function(ms){if(!P)return;ms.forEach(function(m){var el=m.target;if(el.nodeType!==1||!el.hasAttribute("data-v")||!el._it)return;syncVerse(el);
    if(el.classList.contains("speaking")&&!m.oldValue||el.classList.contains("speaking")&&m.oldValue.indexOf("speaking")<0)el.scrollIntoView()})});
  P.mo2.observe(sc,{attributes:true,attributeFilter:["class"],subtree:true,attributeOldValue:true})}

// ---------- Registration ----------
A.hooks.routes.pages=open;
A.hooks.more.push(function(){return h("section",{class:"card"},h("h3",{text:"Reading style"}),
  h("p",{class:"note",style:"margin:0",text:"Pages is a full-screen reader you swipe through one screen at a time; Scroll is one long page."}),
  h("div",{class:"lbl",text:"The Read button on Today"}),styleSwitch("readMode"),h("div",{class:"lbl",text:"The Bible tab"}),styleSwitch("bibleMode"))});
// "Pages or Scroll" for the Aa panel: applies to where you are now and switches at once.
function styleRow(){var hs=location.hash,m;
  var key=/^#\/(read\/|pages\/\d)/.test(hs)?"readMode":"bibleMode";
  return h("div",{class:"lk-style"},h("div",{class:"lbl",text:key==="readMode"?"Reading style for the daily reading":"Reading style for the Bible tab"}),
    styleSwitch(key,function(v){var to=null;
      if(v==="pages"){if((m=hs.match(/^#\/read\/(\d+)/)))to="#/pages/"+m[1];else if((m=hs.match(/^#\/bible\/(\d+)\/(\d+)/)))to="#/pages/b/"+m[1]+"/"+m[2]}
      else{if((m=hs.match(/^#\/pages\/(\d+)/)))to="#/read/"+m[1];else if((m=hs.match(/^#\/pages\/b\/(\d+)\/(\d+)/)))to="#/bible/"+m[1]+"/"+m[2]}
      A.closeSheet();if(to)A.go(to)}))}
window.Pager={open:function(idx){A.go("#/pages/"+idx)},state:function(){return P},relayout:function(){relayout(true)},hooks:HOOKS,styleRow:styleRow};
})();
