/* Journal: the Notes tab as a timeline of reflections, a calmer editor for each day's
   "Carry this today" question, exports (Markdown and a printable page) and an "On this day"
   card on Today. Everything stays in this browser's localStorage (S.journal, S.notes,
   S.rnotes, S.rnoteAt); nothing is sent anywhere except by the user's own Export/Share.
   Routes: #/notes (timeline, ?f=journal|verse|reading, ?q=search, ?v=reading for "By reading"),
   #/notes/<idx> (one reading's notes), #/journal (timeline filtered to journal answers),
   #/write/<idx> (focused journal editor). */
(function(){
"use strict";
var A=window.BibleApp;if(!A)return;
var h=A.h,add=A.add;
function S(){return A.state()}
function setTab(name){document.querySelectorAll("nav.tabs a").forEach(function(a){a.classList.toggle("on",a.dataset.tab===name)})}

// ---------- Prompts ----------
// Tapping a prompt inserts it as a heading line; heading lines are shown in bold and exported as headings.
var PROMPTS=[
  {chip:"About Jesus",head:"What does this show me about Jesus?"},
  {chip:"Today I will",head:"What will I do today because of this?"},
  {chip:"A prayer",head:"A prayer"},
  {chip:"I noticed",head:"What I noticed"},
  {chip:"A question",head:"A question I have"}];
var HEADS={};PROMPTS.forEach(function(p){HEADS[norm(p.head)]=1});
function norm(s){return String(s||"").trim().replace(/[:\s]+$/,"").toLowerCase()}
function isHead(line){return !!HEADS[norm(line)]}

// ---------- Dates ----------
function dayOf(iso){if(!iso)return null;if(/^\d{4}-\d{2}-\d{2}$/.test(iso))return iso;var d=new Date(iso);return isNaN(d)?null:A.laDate(d)}
function ymdDate(ymd){var p=ymd.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2]))}
function niceDate(ymd){return ymd?ymdDate(ymd).toLocaleDateString("en-US",{timeZone:"UTC",month:"long",day:"numeric",year:"numeric"}):""}
function shortDate(ymd){return ymd?ymdDate(ymd).toLocaleDateString("en-US",{timeZone:"UTC",weekday:"short",month:"short",day:"numeric"}):""}
function monthLabel(ym){var p=ym.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,1)).toLocaleDateString("en-US",{timeZone:"UTC",month:"long",year:"numeric"})}
function monthsAgo(ymd,n){var p=ymd.split("-").map(Number),y=p[0],m=p[1]-1-n;while(m<0){m+=12;y--}
  var last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return y+"-"+String(m+1).padStart(2,"0")+"-"+String(Math.min(p[2],last)).padStart(2,"0")}
function words(t){var m=String(t||"").match(/[A-Za-z0-9\u00C0-\u024F\u0370-\u03FF\u0590-\u05FF']+/g);return m?m.length:0}
function plural(n,w){return A.fmt(n)+" "+w+(n===1?"":"s")}

// ---------- Collecting entries ----------
var TYPES={journal:"Journal",verse:"Verse note",reading:"Reading note"};
function entries(){
  var s=S(),out=[],logDate={};if(!A.plan())return out;
  ((s.progress&&s.progress.log)||[]).forEach(function(l){if(l&&l.date)logDate[l.idx]=l.date});
  Object.keys(s.journal||{}).forEach(function(i){var j=s.journal[i];if(!j||!j.a)return;i=Number(i);if(!(i>=0&&i<=515))return;var r=A.reading(i);
    out.push({type:"journal",idx:i,ref:r.ref,title:r.title,date:dayOf(j.date)||dayOf(j.edited),at:j.edited||j.date||"",text:j.a,q:j.q||"",k:j.k||"",kr:j.kr||"",href:"#/write/"+i})});
  Object.keys(s.notes||{}).forEach(function(k){var n=s.notes[k];if(!n||!n.t)return;var p=k.split(".").map(Number);if(!(p[0]>=1&&p[0]<=66))return;
    out.push({type:"verse",key:k,canon:p[0],ch:p[1],v:p[2],idx:A.readingFor(p[0],p[1]),ref:A.CANON[p[0]-1]+" "+p[1]+":"+p[2],date:dayOf(n.at),at:n.at||"",text:n.t,hl:(s.hl||{})[k]||null,href:"#/bible/"+p[0]+"/"+p[1]+"/"+p[2]})});
  Object.keys(s.rnotes||{}).forEach(function(i){var t=s.rnotes[i];if(!t||!String(t).trim())return;i=Number(i);if(!(i>=0&&i<=515))return;var r=A.reading(i),at=(s.rnoteAt||{})[i];
    out.push({type:"reading",idx:i,ref:r.ref,title:r.title,date:dayOf(at)||logDate[i]||null,at:at||logDate[i]||"",text:String(t),href:"#/notes/"+i})});
  out.sort(function(a,b){var x=a.date||"",y=b.date||"";if(x!==y)return x<y?1:-1;return String(a.at)<String(b.at)?1:String(a.at)>String(b.at)?-1:0});
  return out}
function haystack(e){return (e.text+" "+(e.q||"")+" "+(e.k||"")+" "+e.ref+" "+(e.title||"")+" "+TYPES[e.type]).toLowerCase()}
function terms(q){return String(q||"").toLowerCase().split(/\s+/).filter(function(t){return t.length>0})}
function reFor(ts){return ts.length?new RegExp("("+ts.map(function(t){return t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}).join("|")+")","gi"):null}
function marked(text,re){var frag=document.createDocumentFragment();if(!re){frag.appendChild(document.createTextNode(text));return frag}
  var last=0;text.replace(re,function(m,_g,off){frag.appendChild(document.createTextNode(text.slice(last,off)));frag.appendChild(h("mark",{text:m}));last=off+m.length;return m});
  frag.appendChild(document.createTextNode(text.slice(last)));return frag}

// ---------- BSB verse text (cached chapters) ----------
var chMem={};
function verseText(canon,ch,v){var k=canon+"."+ch;if(!chMem[k])chMem[k]=A.chapterVerses("BSB",canon,ch).catch(function(){delete chMem[k];return null});
  return chMem[k].then(function(vs){var x=vs&&vs.filter(function(y){return y.n===v})[0];return x?x.t:null})}

// ---------- Saving ----------
var pend=null;
function persistSoon(){clearTimeout(pend);pend=setTimeout(persistNow,450)}
function persistNow(){if(pend){clearTimeout(pend);pend=null;A.save()}}
window.addEventListener("pagehide",persistNow);
document.addEventListener("visibilitychange",function(){if(document.hidden)persistNow()});
window.addEventListener("hashchange",persistNow);
function setJournal(idx,q,a,carry){var s=S(),t=String(a||"").trim();
  if(!t){delete s.journal[idx];return}
  var e=s.journal[idx]||{date:A.laDate()};e.a=t;if(q)e.q=q;else if(!e.q)e.q="";
  if(carry&&carry.quote){e.k=String(carry.quote).replace(/^[“"]|[”"]$/g,"");if(carry.ref)e.kr=carry.ref}
  e.edited=new Date().toISOString();s.journal[idx]=e}
function setRnote(idx,a){var s=S();s.rnoteAt=s.rnoteAt||{};
  if(!String(a||"").trim()){delete s.rnotes[idx];delete s.rnoteAt[idx];return}
  s.rnotes[idx]=a;s.rnoteAt[idx]=new Date().toISOString()}

// ---------- Keyboard: keep the field in view above the on-screen keyboard ----------
var vv=window.visualViewport;
function visible(){var app=document.getElementById("app"),r=app?app.getBoundingClientRect():{top:0,bottom:window.innerHeight};
  var top=r.top,bot=r.bottom;if(vv){top=Math.max(top,vv.offsetTop);bot=Math.min(bot,vv.offsetTop+vv.height)}
  return {top:top,bottom:bot,over:Math.max(0,Math.round(r.bottom-bot))}}
function activeEditor(){var ae=document.activeElement;return ae&&ae.classList&&ae.classList.contains("jx-ta")?ae:null}
function kbUpdate(){var ta=activeEditor(),v=visible(),root=document.documentElement;
  root.style.setProperty("--jx-kb",(ta?v.over:0)+"px");root.classList.toggle("jx-typing",!!ta);
  document.querySelectorAll(".jx-ta").forEach(fitHeight);
  if(ta)keepInView(ta)}
var kbT=null;function kbSoon(ms){clearTimeout(kbT);kbT=setTimeout(kbUpdate,ms||60)}
if(vv){vv.addEventListener("resize",function(){kbSoon(30)});vv.addEventListener("scroll",function(){kbSoon(30)})}
window.addEventListener("resize",function(){kbSoon(60)});
document.addEventListener("focusin",function(e){if(e.target&&e.target.classList&&e.target.classList.contains("jx-ta")){kbSoon(30);kbSoon(320)}});
document.addEventListener("focusout",function(e){if(e.target&&e.target.classList&&e.target.classList.contains("jx-ta"))setTimeout(kbUpdate,80)});
// Tallest the field may be so that it and its prompt bar fit between the top of the screen and the keyboard.
function fitHeight(ta){var app=document.getElementById("app");if(!app||!document.contains(ta))return;
  var v=visible(),room=Math.max(150,Math.round(v.bottom-v.top-(ta._extra||86)-24)),st=app.scrollTop,min=ta._min||132;
  ta.style.height="auto";var want=Math.max(min,ta.scrollHeight+2);ta.style.height=Math.min(want,room)+"px";
  ta.style.overflowY=want>room?"auto":"hidden";app.scrollTop=st;
  // a field shorter than its text: keep the caret's part of the text in view
  if(want>room&&document.activeElement===ta){var n=ta.value.length,c=ta.selectionEnd||0;
    if(c>=n-1)ta.scrollTop=ta.scrollHeight;
    else{var y=ta.scrollHeight*(ta.value.slice(0,c).split("\n").length/ta.value.split("\n").length);if(y<ta.scrollTop+20||y>ta.scrollTop+ta.clientHeight-20)ta.scrollTop=Math.max(0,y-ta.clientHeight/2)}}}
function keepInView(ta){var app=document.getElementById("app"),box=ta.closest(".jx-ed")||ta;if(!app)return;
  var v=visible(),r=box.getBoundingClientRect(),tr=ta.getBoundingClientRect(),d=0;
  if(r.bottom>v.bottom-10)d=r.bottom-(v.bottom-10);
  if(tr.top-d<v.top+10)d=tr.top-(v.top+10);
  if(Math.abs(d)>1)app.scrollTop+=d}

// ---------- The editor ----------
// o: {value, placeholder, label, onChange(text), prompts, min, cls}
function editor(o){
  var ta=h("textarea",{class:"jx-ta",placeholder:o.placeholder||"",
    "aria-label":o.label||"Journal entry",autocapitalize:"sentences",autocomplete:"off",spellcheck:"true",enterkeyhint:"enter"});
  ta.value=o.value||"";ta._min=o.min||132;ta._extra=o.prompts===false?40:86;
  var saved=h("span",{class:"jx-saved","aria-live":"polite"}),wc=h("span",{class:"jx-wc num"});
  var fadeT=null,typed=false;
  function count(){var n=words(ta.value);wc.textContent=n?plural(n,"word"):""}
  function showSaved(){saved.textContent="Saved";saved.classList.add("on");clearTimeout(fadeT);fadeT=setTimeout(function(){saved.classList.remove("on")},1600)}
  var showT=null;
  ta.addEventListener("input",function(){typed=true;o.onChange(ta.value);persistSoon();count();fitHeight(ta);
    if(activeEditor()===ta)keepInView(ta);clearTimeout(showT);saved.classList.remove("on");showT=setTimeout(showSaved,600)});
  ta.addEventListener("blur",function(){persistNow();if(typed){clearTimeout(showT);showSaved()}});
  var bar=null;
  if(o.prompts!==false){bar=h("div",{class:"jx-bar",role:"group","aria-label":"Add a heading"});
    PROMPTS.forEach(function(p){var b=h("button",{type:"button",class:"jx-chip","aria-label":"Add heading: "+p.head,title:p.head,text:"+ "+p.chip});
      // keep the keyboard up: don't let the tap take focus from the field
      b.addEventListener("pointerdown",function(e){if(activeEditor()===ta)e.preventDefault()});
      b.addEventListener("mousedown",function(e){if(activeEditor()===ta)e.preventDefault()});
      b.addEventListener("click",function(){insertHead(ta,p.head)});bar.appendChild(b)})}
  var wrap=h("div",{class:"jx-ed"+(o.cls?" "+o.cls:"")},ta,bar,h("div",{class:"jx-foot"},saved,wc));
  count();setTimeout(function(){fitHeight(ta)},0);
  return {el:wrap,ta:ta}}
function insertHead(ta,head){
  var v=ta.value,lines=v.split("\n"),pos=0,found=-1,i;
  for(i=0;i<lines.length;i++){if(norm(lines[i])===norm(head)){found=i;break}pos+=lines[i].length+1}
  var caret;
  if(found>=0){// already there: move to the end of that section
    var headEnd=pos+lines[found].length,end=headEnd,j;for(j=found+1;j<lines.length;j++){if(isHead(lines[j]))break;end+=lines[j].length+1}
    caret=Math.min(end,v.length);while(caret>headEnd&&v.charAt(caret-1)==="\n")caret--;
    if(caret===headEnd){ta.value=v.slice(0,headEnd)+"\n"+v.slice(headEnd);caret=headEnd+1}
  }else{
    var s=typeof ta.selectionStart==="number"&&document.activeElement===ta?ta.selectionStart:v.length,e=document.activeElement===ta?ta.selectionEnd:s;
    // put headings at the start of a line
    var nl=v.indexOf("\n",e);if(v.slice(s,e)===""&&s>0&&v.charAt(s-1)!=="\n"){s=e=nl<0?v.length:nl}
    var before=v.slice(0,s),after=v.slice(e);
    var pre=!before.trim()?"":/\n\n$/.test(before)?"":/\n$/.test(before)?"\n":"\n\n";
    if(!before.trim())before="";
    var ins=pre+head+"\n";caret=before.length+ins.length;
    var post=after&&!/^\n/.test(after)?"\n":"";
    ta.value=before+ins+post+after}
  ta.focus();try{ta.setSelectionRange(caret,caret)}catch(err){}
  ta.dispatchEvent(new Event("input",{bubbles:true}))}

// Show an answer with heading lines in bold (used in previews)
function richText(text,re){var box=h("div",{class:"jx-rich"});
  String(text).split(/\n/).forEach(function(line){if(isHead(line))box.appendChild(h("div",{class:"jx-h"},marked(line.trim().replace(/:$/,""),re)));
    else if(line.trim())box.appendChild(h("p",{},marked(line,re)));});
  return box}

// ---------- Key phrase for a reading ----------
function carryFor(idx){var j=S().journal[idx];
  if(j&&j.k)return Promise.resolve({quote:j.k,ref:j.kr||"",question:j.q||""});
  return A.getComm(idx).then(function(C){return C&&C.carry?C.carry:null}).catch(function(){return j&&j.q?{question:j.q}:null})}
function keyPhrase(carry){if(!carry||!carry.quote)return null;
  return h("figure",{class:"jx-key"},h("span",{class:"jx-key-l",text:"Key phrase"}),h("blockquote",{text:"“"+String(carry.quote).replace(/^[“"]|[”"]$/g,"")+"”"}),carry.ref?h("figcaption",{text:carry.ref}):null)}

// The journal box at the end of each day's commentary ("Carry this today")
A.hooks.journalBox=function(idx,question,carry){
  var cur=S().journal[idx]||{};
  var ed=editor({value:cur.a||"",placeholder:"Your answer – kept only on this phone",label:"Journal entry: "+question,cls:"jx-inpage",
    onChange:function(t){setJournal(idx,question,t,carry)}});
  return h("div",{class:"jx-boxwrap"},ed.el,h("a",{class:"jx-open",href:"#/write/"+idx,text:"Open in the journal ›"}))};

// ---------- #/write/<idx>: a quiet page for one day's answer ----------
function renderWrite(parts,q,app){setTab("notes");
  var idx=Number(parts[1]);if(!(idx>=0&&idx<=515)){A.go("#/notes");return}
  var r=A.reading(idx),j=S().journal[idx],question=j&&j.q||"",carryNow=null;
  add(app,h("div",{class:"jx-back"},h("a",{href:"#/notes",class:"note",text:"‹ Notes"}),h("a",{href:"#/notes/"+idx,class:"note",text:"All notes for this reading ›"})));
  var head=h("header",{class:"jx-whead"},h("div",{class:"jx-eyebrow",text:"Journal · Reading "+(idx+1)}),h("h2",{text:r.ref}),h("div",{class:"sub",text:r.title}));
  var keyBox=h("div",{class:"jx-keybox"}),qEl=h("p",{class:"jx-q",text:question?question:""});
  if(!question)qEl.hidden=true;
  var ed=editor({value:j?j.a:"",placeholder:"Write freely. Tap a prompt below to add a heading.",label:"Journal entry for "+r.ref,min:200,
    onChange:function(t){setJournal(idx,question,t,carryNow)}});
  var dateEl=h("div",{class:"jx-wdate note",text:j&&j.date?"Started "+niceDate(j.date):"Today · "+niceDate(A.laDate())});
  add(app,h("section",{class:"card jx-write"},head,keyBox,qEl,ed.el,dateEl));
  add(app,h("div",{class:"row jx-wlinks"},h("a",{class:"btn small plain",href:"#/read/"+idx,text:"Read "+r.ref}),h("a",{class:"btn small plain",href:"#/c/"+idx,text:"Commentary"})));
  carryFor(idx).then(function(c){if(!c||!document.contains(ed.ta))return;carryNow=c.quote?c:null;
    var k=keyPhrase(c);if(k)keyBox.appendChild(k);
    if(!question&&c.question){question=c.question;qEl.textContent=question;qEl.hidden=false}
    if(!question&&!c.quote)qEl.hidden=true;fitHeight(ed.ta)});
}

// ---------- #/notes/<idx>: one reading's notes ----------
function rangeKeys(idx){var r=A.reading(idx);return function(k){var p=k.split(".").map(Number);return p[0]===r.canon&&p[1]>=r.ch1&&p[1]<=r.ch2}}
function renderReadingNotes(idx,app){
  var r=A.reading(idx),inR=rangeKeys(idx),s=S();
  add(app,h("div",{class:"jx-back"},h("a",{href:"#/notes",class:"note",text:"‹ All notes"})));
  add(app,h("section",{class:"card reading"},h("div",{class:"sub",text:"Reading "+(idx+1)+" of 516"}),h("h2",{text:r.ref}),h("div",{class:"title",text:r.title}),
    h("div",{class:"row"},h("a",{class:"btn small gold",href:"#/read/"+idx,text:"Read"}),h("a",{class:"btn small plain",href:"#/c/"+idx,text:"Commentary"}))));
  // journal
  var j=s.journal[idx],question=j&&j.q||"",carryNow=null;
  var keyBox=h("div",{class:"jx-keybox"}),qEl=h("p",{class:"jx-q",text:question});if(!question)qEl.hidden=true;
  var ed=editor({value:j?j.a:"",placeholder:"Your answer",label:"Journal entry for "+r.ref,onChange:function(t){setJournal(idx,question,t,carryNow)}});
  add(app,h("section",{class:"card"},h("div",{class:"row jx-ch"},h("h3",{text:"Journal · Carry this today"}),h("a",{class:"note",href:"#/write/"+idx,text:"Full page ›"})),keyBox,qEl,ed.el));
  carryFor(idx).then(function(c){if(!c||!document.contains(ed.ta))return;carryNow=c.quote?c:null;var k=keyPhrase(c);if(k)keyBox.appendChild(k);
    if(!question&&c.question){question=c.question;qEl.textContent=question;qEl.hidden=false}});
  // reading note
  var rn=editor({value:s.rnotes[idx]||"",placeholder:"Thoughts on the whole reading",label:"Reading note for "+r.ref,prompts:false,min:110,onChange:function(t){setRnote(idx,t)}});
  add(app,h("section",{class:"card"},h("h3",{text:"Reading note"}),rn.el));
  // verse notes and highlights
  var keys=Object.keys(Object.assign({},s.notes,s.hl)).filter(inR).sort(function(a,b){var x=a.split(".").map(Number),y=b.split(".").map(Number);return x[1]-y[1]||x[2]-y[2]});
  var vb=h("section",{class:"card"},h("h3",{text:"Verse notes and highlights"}));add(app,vb);
  if(!keys.length){vb.appendChild(h("p",{class:"note",style:"margin:0",text:"Tap any verse while reading to highlight it or add a note."}));return}
  var list=h("div",{class:"jx-vlist"});vb.appendChild(list);
  keys.forEach(function(k){var p=k.split(".").map(Number),c=s.hl[k];
    var vt=h("div",{class:"jx-vt"}),item=h("a",{class:"jx-v",href:"#/bible/"+p[0]+"/"+p[1]+"/"+p[2],style:c?"--hl:"+A.HLC[c]:null},h("strong",{text:A.CANON[p[0]-1]+" "+p[1]+":"+p[2]}),vt);
    if(s.notes[k])item.appendChild(h("div",{class:"jx-vn",text:s.notes[k].t}));list.appendChild(item);
    verseText(p[0],p[1],p[2]).then(function(t){if(t)vt.textContent=t})})}

// ---------- #/notes: the timeline ----------
var PAGE=40;
function renderNotes(parts,q,app){setTab("notes");
  if(!A.plan())return;
  if(parts[0]==="notes"&&parts[1]!=null&&parts[1]!==""){var i=Number(parts[1]);if(i>=0&&i<=515)return renderReadingNotes(i,app)}
  var f=parts[0]==="journal"?"journal":(q.get("f")||"all"),view=q.get("v")==="reading"?"reading":"timeline",qs=q.get("q")||"";
  if(!TYPES[f])f="all";
  var all=entries(),s=S(),cur=s.progress&&s.progress.idx<=515?s.progress.idx:null;
  var counts={all:all.length,journal:0,verse:0,reading:0},totalWords=0;all.forEach(function(e){counts[e.type]++;totalWords+=words(e.text)});
  add(app,h("div",{class:"jx-top"},h("h2",{text:"Notes"}),h("div",{class:"row"},
    h("a",{class:"btn small plain",href:"#/highlights",text:"Highlights"}),
    all.length?h("button",{class:"btn small plain",type:"button",onclick:exportSheet,text:"Export"}):null)));
  if(all.length)add(app,h("p",{class:"jx-stat note num",text:plural(counts.journal,"journal entry").replace("entrys","entries")+" · "+plural(counts.verse,"verse note")+" · "+plural(counts.reading,"reading note")+" · "+plural(totalWords,"word")}));
  if(cur!=null&&!s.journal[cur])add(app,writeNudge(cur));
  if(!all.length){
    add(app,window.Art?Art.empty("book","Your journal starts here","Each day's commentary ends with a “Carry this today” question. Your answers, your notes on verses and your thoughts on each reading will gather here as a timeline you can look back on."):h("p",{class:"note",text:"Your answers, verse notes and reading notes will gather here."}));
    add(app,byReading(cur));return}
  var seg=h("div",{class:"jx-seg",role:"tablist","aria-label":"View"});
  [["timeline","Timeline"],["reading","By reading"]].forEach(function(x){seg.appendChild(h("button",{type:"button",role:"tab","aria-selected":String(view===x[0]),class:view===x[0]?"on":"",text:x[1],onclick:function(){if(view!==x[0])A.go("#/notes"+(x[0]==="reading"?"?v=reading":""))}}))});
  add(app,seg);
  if(view==="reading"){add(app,byReading(cur));return}
  var inp=h("input",{type:"search",class:"jx-search",placeholder:"Search your notes and journal",value:qs,"aria-label":"Search your notes and journal",enterkeyhint:"search",autocomplete:"off"});
  var chips=h("div",{class:"jx-filters",role:"tablist","aria-label":"Show"});
  var out=h("div",{class:"jx-tl"});
  add(app,h("div",{class:"jx-tools"},inp,chips),out);
  function drawChips(n){chips.textContent="";[["all","All"],["journal","Journal"],["verse","Verse notes"],["reading","Reading notes"]].forEach(function(x){
    chips.appendChild(h("button",{type:"button",role:"tab","aria-selected":String(f===x[0]),class:"jx-f"+(f===x[0]?" on":""),onclick:function(){f=x[0];sync();draw()}},x[1],h("span",{class:"num",text:String(n[x[0]])})))})}
  function sync(){var p=[];if(f!=="all")p.push("f="+f);if(inp.value.trim())p.push("q="+encodeURIComponent(inp.value.trim()));history.replaceState(null,"","#/notes"+(p.length?"?"+p.join("&"):""))}
  var shown=PAGE;
  function draw(){var ts=terms(inp.value),re=reFor(ts);
    var hits=ts.length?all.filter(function(e){var hs=haystack(e);return ts.every(function(t){return hs.indexOf(t)>=0})}):all;
    var n={all:hits.length,journal:0,verse:0,reading:0};hits.forEach(function(e){n[e.type]++});drawChips(n);
    var list=f==="all"?hits:hits.filter(function(e){return e.type===f});
    out.textContent="";
    if(!list.length){out.appendChild(h("div",{class:"jx-none"},h("p",{text:ts.length?"Nothing in your notes matches “"+inp.value.trim()+"”.":f==="journal"?"No journal answers yet. Each day's commentary ends with a question to carry with you.":f==="verse"?"No verse notes yet. Tap any verse while reading to add one.":"No reading notes yet. Each reading's notes page has room for your thoughts on the whole reading."})));return}
    var month=null,group=null;
    list.slice(0,shown).forEach(function(e){var m=e.date?e.date.slice(0,7):"undated";
      if(m!==month){month=m;var cnt=list.filter(function(x){return (x.date?x.date.slice(0,7):"undated")===m}).length;
        out.appendChild(h("h3",{class:"jx-month"},h("span",{text:m==="undated"?"Undated":monthLabel(m)}),h("span",{class:"num",text:String(cnt)})));
        group=h("div",{class:"jx-group"});out.appendChild(group)}
      group.appendChild(card(e,re,ts))});
    if(list.length>shown)out.appendChild(h("button",{type:"button",class:"btn plain jx-more",text:"Show "+Math.min(PAGE,list.length-shown)+" more",onclick:function(){shown+=PAGE;var st=document.getElementById("app").scrollTop;draw();document.getElementById("app").scrollTop=st}}))}
  var t=null;inp.addEventListener("input",function(){clearTimeout(t);t=setTimeout(function(){shown=PAGE;sync();draw()},140)});
  inp.addEventListener("keydown",function(e){if(e.key==="Enter")inp.blur()});
  draw()}
function writeNudge(cur){var r=A.reading(cur);
  return h("a",{class:"jx-nudge",href:"#/write/"+cur},h("span",{class:"jx-nudge-i","aria-hidden":"true",html:window.Art?Art.ornament("lamp"):""}),
    h("span",{},h("b",{text:"Reflect on "+r.ref}),h("span",{class:"note",text:"Answer today's question in your journal"})),h("span",{class:"chev","aria-hidden":"true",text:"›"}))}
function snippetFor(e,re,ts){var t=String(e.text).replace(/\s*\n\s*/g," \u00b7 ").trim();
  if(re){var low=t.toLowerCase(),at=-1;ts.forEach(function(x){var p=low.indexOf(x);if(p>=0&&(at<0||p<at))at=p});
    if(at>70){var st=t.lastIndexOf(" ",at-50);t="… "+t.slice(st>0?st+1:at-50)}}
  return t}
function card(e,re,ts){
  var el=h("a",{class:"jx-e jx-"+e.type+(e.hl?" jx-hl":""),href:e.href,style:e.hl?"--hl:"+A.HLC[e.hl]:null});
  el.appendChild(h("div",{class:"jx-eh"},h("span",{class:"jx-type",text:TYPES[e.type]}),h("span",{class:"jx-date",text:e.date?shortDate(e.date):""})));
  el.appendChild(h("div",{class:"jx-ref"},marked(e.ref,re),e.type!=="verse"&&e.title?h("span",{class:"jx-title"},marked(" · "+e.title,re)):null));
  if(e.type==="journal"&&e.q)el.appendChild(h("div",{class:"jx-eq"},marked(e.q,re)));
  if(e.type==="verse"){var vt=h("div",{class:"jx-evt"});el.appendChild(vt);verseText(e.canon,e.ch,e.v).then(function(t){if(t)vt.textContent=/[”"’]$/.test(t)?t:"“"+t+"”"})}
  el.appendChild(h("div",{class:"jx-snip"},marked(snippetFor(e,re,ts),re)));
  return el}
function byReading(cur){var s=S(),ids={};
  function mark(k){var p=k.split(".").map(Number),ri=A.readingFor(p[0],p[1]);if(ri!=null)ids[ri]=1}
  Object.keys(s.notes).forEach(mark);Object.keys(s.hl).forEach(mark);Object.keys(s.rnotes).forEach(function(i){ids[i]=1});Object.keys(s.journal).forEach(function(i){ids[i]=1});
  if(cur!=null)ids[cur]=1;
  var list=Object.keys(ids).map(Number).filter(function(i){return i>=0&&i<=515}).sort(function(a,b){return a-b});
  var pick=h("select",{class:"f","aria-label":"Open any reading's notes"});A.plan().sections.forEach(function(x,i){pick.appendChild(h("option",{value:i,text:(i+1)+". "+x.ref}))});
  if(cur!=null)pick.value=String(cur);pick.onchange=function(){A.go("#/notes/"+pick.value)};
  return h("div",{class:"jx-byr"},h("div",{class:"card"},h("h3",{text:"Open any reading's notes"}),pick),
    list.length?h("div",{class:"list"},list.map(function(i){var r=A.reading(i),inR=rangeKeys(i);
      var n=Object.keys(s.notes).filter(inR).length,hl=Object.keys(s.hl).filter(inR).length,bits=[];
      if(n)bits.push(plural(n,"note"));if(hl)bits.push(plural(hl,"highlight"));if(s.rnotes[i])bits.push("reading note");if(s.journal[i])bits.push("journal");
      return h("a",{href:"#/notes/"+i},h("span",{},r.ref,h("div",{class:"m",text:bits.join(" · ")||"Nothing yet"})),h("span",{class:"r",text:"#"+(i+1)}))})):null)}

// ---------- Export ----------
var INC_KEY="journalExport";
function exportSheet(){var s=S(),pref=s.settings[INC_KEY]||{order:"reading",journal:true,verse:true,reading:true};
  function radio(name,val,label){var i=h("input",{type:"radio",name:name,value:val});if(pref[name]===val)i.checked=true;return h("label",{class:"jx-opt"},i,h("span",{text:label}))}
  function box(key,label){var i=h("input",{type:"checkbox",value:key});i.checked=pref[key]!==false;return h("label",{class:"jx-opt"},i,h("span",{text:label}))}
  var sh=A.openSheet(h("h3",{text:"Export my journal"}),
    h("p",{class:"note",style:"margin:0",text:"Made here on your phone. It goes only where you choose to send or save it."}),
    h("fieldset",{class:"jx-fs"},h("legend",{text:"Order"}),radio("order","reading","Reading plan order"),radio("order","date","Date order (oldest first)")),
    h("fieldset",{class:"jx-fs"},h("legend",{text:"Include"}),box("journal","Journal answers"),box("reading","Reading notes"),box("verse","Verse notes, with the verse text (BSB)")),
    h("div",{class:"row"},h("button",{class:"btn gold",type:"button",onclick:function(){go("md")},text:"Markdown file"}),h("button",{class:"btn ghost",type:"button",onclick:function(){go("print")},text:"Printable page / PDF"})));
  function read(){var o={order:sh.querySelector("input[name=order]:checked").value};sh.querySelectorAll("input[type=checkbox]").forEach(function(c){o[c.value]=c.checked});s.settings[INC_KEY]=o;A.save();return o}
  function go(kind){var o=read();if(!o.journal&&!o.verse&&!o.reading){A.toast("Choose something to include.");return}
    A.toast("Preparing your journal…",1400);
    buildModel(o).then(function(m){A.closeSheet();if(kind==="md")shareFile(fileName("md"),toMarkdown(m),"text/markdown");else printView(m)}).catch(function(e){console.error(e);A.toast("Could not prepare the export.")})}}
function fileName(ext){return "my-bible-journal-"+A.laDate()+"."+ext}
// Gather entries for export with verse texts and key phrases filled in.
function buildModel(o){var list=entries().filter(function(e){return o[e.type]});
  var jobs=list.map(function(e){
    if(e.type==="verse")return verseText(e.canon,e.ch,e.v).then(function(t){e.vt=t});
    if(e.type==="journal"&&(!e.k||!e.q))return A.getComm(e.idx).then(function(C){if(C&&C.carry){if(!e.k&&C.carry.quote){e.k=String(C.carry.quote).replace(/^[“"]|[”"]$/g,"");e.kr=C.carry.ref||""}if(!e.q)e.q=C.carry.question||""}}).catch(function(){});
    return null});
  return Promise.all(jobs).then(function(){var groups=[],by={};
    if(o.order==="date"){list.sort(function(a,b){var x=a.date||"9999",y=b.date||"9999";if(x!==y)return x<y?-1:1;return String(a.at)<String(b.at)?-1:1});
      list.forEach(function(e){var k=e.date?e.date.slice(0,7):"undated";if(!by[k]){by[k]={title:k==="undated"?"Undated":monthLabel(k),items:[]};groups.push(by[k])}by[k].items.push(e)})}
    else{var rank={journal:0,reading:1,verse:2};
      list.forEach(function(e){var k=e.idx!=null?"r"+e.idx:"b"+e.canon+"."+e.ch;if(!by[k]){var r=e.idx!=null?A.reading(e.idx):null;
        by[k]={sort:e.idx!=null?e.idx:1000+e.canon*200+e.ch,title:r?r.ref:A.CANON[e.canon-1]+" "+e.ch,sub:r?"Reading "+(e.idx+1)+" · "+r.title:"",items:[]};groups.push(by[k])}by[k].items.push(e)});
      groups.sort(function(a,b){return a.sort-b.sort});
      groups.forEach(function(g){g.items.sort(function(a,b){return rank[a.type]-rank[b.type]||(a.ch||0)-(b.ch||0)||(a.v||0)-(b.v||0)})})}
    var c={journal:0,verse:0,reading:0};list.forEach(function(e){c[e.type]++});
    return {order:o.order,groups:groups,counts:c,total:list.length,made:A.laDate()}})}
function countLine(m){var b=[];if(m.counts.journal)b.push(plural(m.counts.journal,"journal entry").replace("entrys","entries"));if(m.counts.reading)b.push(plural(m.counts.reading,"reading note"));if(m.counts.verse)b.push(plural(m.counts.verse,"verse note"));return b.join(" · ")}
function hlName(c){return c?c.charAt(0).toUpperCase()+c.slice(1)+" highlight":""}
// Headings become bold lines; single line breaks are kept with Markdown's two-space break.
function mdBody(text){var L=String(text).replace(/\r/g,"").split("\n"),out=[];
  L.forEach(function(l,i){if(isHead(l)){out.push("","**"+l.trim().replace(/:$/,"")+"**","");return}
    var nx=L[i+1];out.push(l.replace(/\s+$/,"")+(l.trim()&&nx!=null&&nx.trim()&&!isHead(nx)?"  ":""))});
  return out.join("\n").replace(/\n{3,}/g,"\n\n").trim()}
// Number ranges use a plain hyphen (Matthew 1-2), as in the app.
function ranges(s){return s.replace(/(\d)\u2013(?=\d)/g,"$1-")}
function toMarkdown(m){var L=[];
  L.push("# My Bible journal","","Exported "+niceDate(m.made)+" · "+countLine(m)+" · "+(m.order==="date"?"in date order":"in reading order"),"");
  m.groups.forEach(function(g){L.push("## "+g.title);if(g.sub)L.push("*"+g.sub+"*");L.push("");
    g.items.forEach(function(e){
      if(e.type==="journal"){L.push("### Journal"+(m.order==="date"?" · "+e.ref:"")+(e.date?" · "+niceDate(e.date):""));L.push("");
        if(e.k)L.push("> “"+e.k+"”"+(e.kr?" ("+e.kr.replace(/[()]/g,"")+")":""),"");
        if(e.q)L.push("**Carry this today:** "+e.q,"");
        L.push(mdBody(e.text),"")}
      else if(e.type==="reading"){L.push("### Reading note"+(m.order==="date"?" · "+e.ref:"")+(e.date?" · "+niceDate(e.date):""),"",mdBody(e.text),"")}
      else{L.push("### "+e.ref+(e.hl?" · "+hlName(e.hl):"")+(e.date?" · "+niceDate(e.date):""),"");
        if(e.vt)L.push("> "+e.vt+" (BSB)","");L.push(mdBody(e.text),"")}});
    L.push("---","")});
  L.push("*Kept on my phone in the Bible reading app. Scripture quotations marked BSB are from the Berean Standard Bible.*","");
  return ranges(L.join("\n"))}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function htmlBody(text){var out=[],para=[];function flush(){if(para.length){out.push("<p>"+para.map(esc).join("<br>")+"</p>");para=[]}}
  String(text).split("\n").forEach(function(l){if(isHead(l)){flush();out.push("<h5>"+esc(l.trim().replace(/:$/,""))+"</h5>")}else if(!l.trim())flush();else para.push(l)});flush();return out.join("")}
var PRINT_CSS=[
  ".jx-doc{font-family:Arial,Helvetica,sans-serif;color:#1d2433;background:#fbf8ef;line-height:1.55;font-size:15px}",
  ".jx-doc .wrap{max-width:720px;margin:0 auto;padding:28px 22px 40px}",
  ".jx-doc .cover{text-align:center;padding:26px 0 18px;border-bottom:2px solid #c9a24a;margin-bottom:8px}",
  ".jx-doc .cover h1{font-size:30px;color:#0f1f3d;margin:0 0 6px;letter-spacing:-.01em}",
  ".jx-doc .cover p{margin:2px 0;color:#5b6478;font-size:13px}",
  ".jx-doc .orn{color:#c9a24a;font-size:18px;letter-spacing:.5em}",
  ".jx-doc h2{font-size:21px;color:#0f1f3d;margin:30px 0 2px;padding-top:6px;border-top:1px solid #e2d6b4}",
  ".jx-doc section:first-of-type h2{border-top:0;margin-top:18px}",
  ".jx-doc .gsub{color:#7a6a3f;font-size:12.5px;margin:0 0 10px;letter-spacing:.02em}",
  ".jx-doc .e{margin:14px 0 0;padding:12px 14px;background:#fff;border:1px solid #e6dcc2;border-left:4px solid #c9a24a;border-radius:6px;break-inside:avoid;page-break-inside:avoid}",
  ".jx-doc .e.reading{border-left-color:#6e7fa8}.jx-doc .e.verse{border-left-color:var(--hl,#b9ad8c)}",
  ".jx-doc .eh{display:flex;justify-content:space-between;gap:10px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7a6a3f;font-weight:bold;margin-bottom:6px}",
  ".jx-doc .eh span:last-child{letter-spacing:.04em;text-transform:none;font-weight:normal;color:#5b6478}",
  ".jx-doc blockquote{margin:6px 0 8px;padding:8px 12px;background:#0f1f3d;color:#f0d996;border-radius:5px;font-size:15px}",
  ".jx-doc blockquote small{display:block;color:#a9b4cc;font-size:11.5px;margin-top:3px}",
  ".jx-doc .vt{margin:4px 0 8px;padding-left:10px;border-left:2px solid #e2d6b4;color:#3c4458;font-style:italic}",
  ".jx-doc .vt small{font-style:normal;color:#7a6a3f}",
  ".jx-doc .q{color:#0f1f3d;font-weight:bold;margin:4px 0 8px}",
  ".jx-doc h5{font-size:13px;color:#7a5a12;margin:10px 0 2px;letter-spacing:.02em}",
  ".jx-doc p{margin:0 0 8px}",
  ".jx-doc .foot{margin-top:34px;text-align:center;color:#7d8597;font-size:11.5px}",
  "@media print{.jx-doc{background:#fff;font-size:12pt}.jx-doc .wrap{padding:0;max-width:none}.jx-doc .e{border-top-color:#ddd;border-right-color:#ddd;border-bottom-color:#ddd}.jx-doc h2{break-after:avoid;page-break-after:avoid}.jx-doc blockquote{-webkit-print-color-adjust:exact;print-color-adjust:exact}}",
  "@page{margin:16mm 14mm}"].join("\n");
function toHTMLInner(m){var o=[];
  o.push('<div class="wrap"><header class="cover"><div class="orn">✦ ✦ ✦</div><h1>My Bible journal</h1><p>'+esc(countLine(m))+'</p><p>Exported '+esc(niceDate(m.made))+' · '+(m.order==="date"?"in date order":"in reading order")+'</p></header>');
  m.groups.forEach(function(g){o.push("<section><h2>"+esc(g.title)+"</h2>"+(g.sub?'<p class="gsub">'+esc(g.sub)+"</p>":""));
    g.items.forEach(function(e){var when=e.date?esc(niceDate(e.date)):"",ref=m.order==="date"&&e.type!=="verse"?" · "+esc(e.ref):"";
      if(e.type==="journal")o.push('<article class="e journal"><div class="eh"><span>Journal'+ref+'</span><span>'+when+'</span></div>'+
        (e.k?"<blockquote>“"+esc(e.k)+"”"+(e.kr?"<small>"+esc(e.kr)+"</small>":"")+"</blockquote>":"")+(e.q?'<div class="q">'+esc(e.q)+"</div>":"")+htmlBody(e.text)+"</article>");
      else if(e.type==="reading")o.push('<article class="e reading"><div class="eh"><span>Reading note'+ref+'</span><span>'+when+'</span></div>'+htmlBody(e.text)+"</article>");
      else o.push('<article class="e verse"'+(e.hl?' style="--hl:'+esc(A.HLC[e.hl])+'"':"")+'><div class="eh"><span>'+esc(e.ref)+(e.hl?" · "+esc(hlName(e.hl)):"")+'</span><span>'+when+'</span></div>'+
        (e.vt?'<div class="vt">'+esc(e.vt)+' <small>(BSB)</small></div>':"")+htmlBody(e.text)+"</article>")});
    o.push("</section>")});
  o.push('<p class="foot">Kept in the Bible reading app. Scripture quotations marked BSB are from the Berean Standard Bible.</p></div>');
  return o.join("")}
function toHTML(m){return ranges('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>My Bible journal</title><style>html,body{margin:0}'+PRINT_CSS+'</style></head><body class="jx-doc">'+toHTMLInner(m)+"</body></html>")}
function shareFile(name,text,type){var file=null;
  try{file=new File([text],name,{type:type})}catch(e){}
  if(file&&navigator.canShare&&navigator.share){var ok=false;try{ok=navigator.canShare({files:[file]})}catch(e){}
    if(!ok&&type!=="text/plain"){try{var f2=new File([text],name,{type:"text/plain"});if(navigator.canShare({files:[f2]})){file=f2;ok=true}}catch(e){}}
    if(ok){navigator.share({files:[file],title:name}).catch(function(e){if(e&&e.name!=="AbortError")download()});return}}
  download();
  function download(){var a=h("a",{href:URL.createObjectURL(new Blob([text],{type:type})),download:name});document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},2000);A.toast("Saved "+name)}}
// The printable page opens over the app; Print uses the phone's print sheet (Save as PDF from there).
function printView(m){closePrint();
  var html=toHTML(m),root=document.documentElement;
  var doc=h("div",{class:"jx-doc",html:ranges(toHTMLInner(m))});
  var bar=h("div",{class:"jx-pbar"},h("button",{type:"button",class:"btn small plain",onclick:closePrint,text:"Close"}),
    h("button",{type:"button",class:"btn small plain",onclick:function(){shareFile(fileName("html"),html,"text/html")},text:"Share file"}),
    h("button",{type:"button",class:"btn small gold",onclick:function(){window.print()},text:"Print / Save as PDF"}));
  var ov=h("div",{class:"jx-print",role:"dialog","aria-modal":"true","aria-label":"Printable journal"},h("style",{text:PRINT_CSS}),bar,h("div",{class:"jx-pscroll"},doc));
  document.body.appendChild(ov);root.classList.add("jx-printing");
  window.addEventListener("hashchange",closePrint);
  return ov}
function closePrint(){var ov=document.querySelector(".jx-print");if(ov)ov.remove();document.documentElement.classList.remove("jx-printing");window.removeEventListener("hashchange",closePrint)}

// ---------- On this day (Today) ----------
var AGO=[[12,"1 year ago"],[6,"6 months ago"],[3,"3 months ago"],[1,"1 month ago"]];
function onThisDay(today){var all=entries(),byDay={};all.forEach(function(e){if(e.date)(byDay[e.date]=byDay[e.date]||[]).push(e)});
  for(var i=0;i<AGO.length;i++){var d=monthsAgo(today,AGO[i][0]);if(byDay[d])return {label:AGO[i][1],date:d,items:byDay[d]}}return null}
A.hooks.today.push(function(){var s=S(),today=A.laDate();if(s.settings.otdHidden===today)return null;
  var o=onThisDay(today);if(!o)return null;
  var first=o.items.filter(function(e){return e.type==="journal"})[0]||o.items[0];
  var el=h("section",{class:"card jx-otd","aria-label":"On this day"},
    h("button",{type:"button",class:"dismiss","aria-label":"Hide for today",title:"Hide for today",text:"✕",onclick:function(){s.settings.otdHidden=today;A.save();el.remove()}}),
    h("div",{class:"jx-otd-h"},h("span",{class:"jx-otd-i","aria-hidden":"true",html:window.Art?Art.ornament("star"):""}),h("h3",{text:"On this day · "+o.label})),
    h("a",{class:"jx-otd-e",href:first.href},h("div",{class:"jx-otd-ref"},h("b",{text:first.ref}),h("span",{class:"note",text:niceDate(o.date)})),
      h("div",{class:"jx-otd-t",text:String(first.text).replace(/\s*\n\s*/g," · ")})),
    o.items.length>1?h("a",{class:"note jx-otd-more",href:"#/notes",text:"And "+plural(o.items.length-1,"more entry").replace("entrys","entries")+" from that day ›"}):null);
  return el});

// ---------- More ----------
A.hooks.more.push(function(){var n=entries().length;
  return h("section",{class:"card"},h("h3",{text:"Journal"}),
    h("p",{class:"note",style:"margin:0",text:n?"Export your journal answers, reading notes and verse notes as a Markdown file or a printable page you can save as a PDF.":"Your journal answers and notes will appear in the Notes tab."}),
    h("div",{class:"row"},h("a",{class:"btn small plain",href:"#/notes",text:"Open Notes"}),n?h("button",{class:"btn small gold",type:"button",onclick:exportSheet,text:"Export my journal"}):null))});

// ---------- Routes ----------
A.hooks.routes.notes=renderNotes;
A.hooks.routes.journal=renderNotes;
A.hooks.routes.write=renderWrite;
window.Journal={entries:entries,buildModel:buildModel,toMarkdown:toMarkdown,toHTML:toHTML,exportSheet:exportSheet,onThisDay:onThisDay,printView:printView};
})();
