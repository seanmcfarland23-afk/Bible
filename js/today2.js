/* Today, refreshed: a greeting, one focused reading card, a commentary teaser, a row of
   small progress tiles and the last few readings. Also the "What's new" tour shown once
   after each update (window.WhatsNew.open() reopens it; More › About has a button).
   Draws through BibleApp.hooks.todayView; app.js keeps the older Today as a fallback. */
(function(){
"use strict";
var A=window.BibleApp;if(!A)return;
var h=A.h,add=A.add;
function S(){return A.state()}
var RM=window.matchMedia?matchMedia("(prefers-reduced-motion: reduce)"):null;
function still(){return !!(RM&&RM.matches)}
function dayDiff(a,b){var x=a.split("-").map(Number),y=b.split("-").map(Number);return Math.round((Date.UTC(y[0],y[1]-1,y[2])-Date.UTC(x[0],x[1]-1,x[2]))/864e5)}
function plural(n,w,ws){return A.fmt(n)+" "+(n===1?w:(ws||w+"s"))}
function svg(path,cls){return '<svg viewBox="0 0 24 24" aria-hidden="true"'+(cls?' class="'+cls+'"':'')+'>'+path+'</svg>'}
var I={
  book:'<path d="M4 5.5C6.5 4 9.5 4 12 5.5v14c-2.5-1.5-5.5-1.5-8 0z"/><path d="M20 5.5C17.5 4 14.5 4 12 5.5v14c2.5-1.5 5.5-1.5 8 0z"/>',
  speaker:'<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  flame:'<path d="M12 2.8c1 3.5 5.6 5.7 5.6 11a5.6 5.6 0 0 1-11.2 0c0-2.6 1.3-4.4 2.7-5.7.1 2 1 3.3 2.3 3.9-.6-3.6.1-6.6.6-9.2z"/>',
  path:'<path d="M5 20c0-4 3-5 7-5s7-1 7-5-3-5-7-5"/><circle cx="12" cy="5" r="1.6"/><circle cx="5" cy="20" r="1.6"/>',
  chev:'<path d="M9 6l6 6-6 6"/>',
  down:'<path d="M6 9l6 6 6-6"/>',
  pen:'<path d="M5 19l1-4 10-10 3 3-10 10z"/><path d="M14 7l3 3"/>',
  ext:'<path d="M14 5h5v5M19 5l-8 8"/><path d="M17 13v6H5V7h6"/>',
  heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  heartF:'<path class="f" d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  share:'<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M6 12v7h12v-7"/>',
  spark:'<path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6z"/>'};

// ---------- Greeting ----------
function greeting(){var hr=new Date().getHours();return hr>=4&&hr<12?"Good morning":hr>=12&&hr<17?"Good afternoon":"Good evening"}
function longToday(){return new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}

// ---------- Small parts ----------
function readHref(idx){return (S().settings.readMode!=="scroll"&&A.hooks.routes.pages?"#/pages/":"#/read/")+idx}
function bookBar(c){var pct=(c.sectionNo-1)/c.sectionCount*100,w=100/c.sectionCount;
  return h("span",{class:"t2-bar","aria-hidden":"true"},h("i",{style:"width:"+pct.toFixed(2)+"%"}),h("b",{style:"left:"+pct.toFixed(2)+"%;width:"+w.toFixed(2)+"%"}))}

function doneNote(p,lastLog,todayDone){var dr=A.reading(lastLog.idx),el;
  var msg=todayDone.length>1?"Done today: "+todayDone.map(function(l){return A.reading(l.idx).ref}).join(", ")+". You're "+(todayDone.length-1)+" reading"+(todayDone.length>2?"s":"")+" ahead.":"Today's reading is done: "+dr.ref+".";
  el=h("section",{class:"t2-done",role:"status"},
    h("span",{class:"t2-donei",html:svg(I.check)}),
    h("div",{class:"t2-donet"},h("div",{class:"t2-donem",text:msg}),
      h("div",{class:"t2-donea"},h("button",{class:"t2-link",onclick:A.undo,text:"Undo"}),h("span",{"aria-hidden":"true",text:"·"}),h("a",{class:"t2-link",href:"#/c/"+lastLog.idx,text:"Its commentary"}))),
    h("button",{class:"t2-x","aria-label":"Dismiss",title:"Dismiss",html:svg(I.close),onclick:function(){S().settings.doneHidden=lastLog.at;A.save();
      if(still()){el.remove();return}el.classList.add("out");setTimeout(function(){el.remove()},260)}}));
  return el}

function readingCard(c,mode,todayDone){
  // mode: "today" | "ahead" | "behind"
  var tag=mode==="ahead"?(todayDone.length>1?"Get ahead · next reading":"Get ahead · tomorrow's reading"):mode==="behind"?"Welcome back":"Today's reading";
  var card=h("section",{class:"t2-main"+(mode==="ahead"?" ahead":""),"aria-label":mode==="ahead"?"Get ahead: tomorrow's reading":"Today's reading",style:"--accent:"+(A.ACCENT[c.motif]||"#c9a24a")},
    h("div",{class:"t2-tag",text:tag}),
    mode==="behind"?h("p",{class:"t2-welcome",text:"His mercies are new every morning, and your place is saved. Pick up right where you left off – no catching up required."}):null,
    h("h2",{class:"t2-ref",text:c.ref}),
    h("div",{class:"t2-title",text:c.title}),
    h("div",{class:"t2-progline"},bookBar(c),h("span",{class:"num",text:c.book+" · "+c.sectionNo+" of "+c.sectionCount+(c.bookStart?" · a new book":"")+" · about "+c.minutes+" min"})),
    h("a",{class:"btn gold t2-read",href:readHref(c.idx),html:svg(I.book)+"<span>"+(mode==="behind"?"Pick up where you left off":mode==="ahead"?"Read ahead":"Read")+"</span>"}),
    h("div",{class:"t2-two"},
      h("button",{class:"btn ghost",onclick:function(){A.listenChoice(c.idx)},html:svg(I.speaker)+"<span>Listen</span>"}),
      h("button",{class:"btn ghost",onclick:A.markComplete,html:svg(I.check)+"<span>"+(mode==="ahead"?"Mark complete early":"Mark complete")+"</span>"})),
    h("div",{class:"t2-links"},
      h("a",{href:"#/notes/"+c.idx,html:svg(I.pen)+"<span>Notes for this reading</span>"}),
      h("a",{href:c.esvUrl,target:"_blank",rel:"noopener",html:"<span>ESV</span>"+svg(I.ext)})));
  return card}

// Commentary: the first lines as a teaser; "Keep reading" opens the rest in place.
// The header still folds the whole section away (S.settings.commShut), as before.
function commentary(c,mode,todayDone){
  var wrap=h("section",{class:"t2-comm"}),box=h("div",{id:"todayComm",class:"t2-cbox"}),shut=!!S().settings.commShut;box.hidden=shut;
  var label=mode==="ahead"?(todayDone.length>1?"Next reading's commentary":"Tomorrow's commentary"):"Today's commentary";
  var tog=h("button",{class:"collapser t2-chead","aria-expanded":String(!shut),"aria-controls":"todayComm"},h("span",{text:label}),h("span",{class:"chev","aria-hidden":"true",text:"▾"}));
  tog.onclick=function(){shut=!shut;box.hidden=shut;tog.setAttribute("aria-expanded",String(!shut));S().settings.commShut=shut;A.save()};
  add(wrap,tog,box);
  box.appendChild(h("div",{class:"skel page-skel",role:"status","aria-label":"Loading commentary",html:"<i></i><i></i><i></i><i class=s></i><b></b><i></i><i></i><i class=s></i>"}));
  var r=A.reading(c.idx),ix=A.commIndex();
  (ix?Promise.resolve(ix):A.loadCommIndex()).then(function(){return A.getComm(c.idx)}).then(function(C){
    box.textContent="";var page=A.commentaryView(C,r),clip=h("div",{class:"t2-clip"},page);
    var more=h("div",{class:"t2-more"},
      h("button",{class:"btn gold small",onclick:function(){clip.classList.add("open");more.remove();box.appendChild(less)},text:"Keep reading"}),
      h("a",{class:"btn plain small",href:"#/c/"+c.idx,text:"Open as a page"}));
    var less=h("div",{class:"t2-less"},h("button",{class:"btn plain small",onclick:function(){clip.classList.remove("open");less.remove();clip.appendChild(more);tog.scrollIntoView({block:"start",behavior:still()?"auto":"smooth"})},text:"Show less"}));
    add(clip,more);add(box,clip)}).catch(function(){
    box.textContent="";
    box.appendChild(h("div",{class:"t2-cempty"},window.Art?h("span",{class:"t2-corn",html:Art.ornament("book")}):null,h("p",{class:"note",style:"margin:0",text:navigator.onLine?
      (mode!=="ahead"?"Commentary for this reading isn't published yet. New commentary is added each morning; check back later.":"Commentary for this reading isn't published yet. It usually arrives the morning it's due."):
      "You're offline and this commentary hasn't been saved on this phone yet. Open the app once while online and it will be kept for offline use."})))});
  return wrap}

function tiles(p,st,c){
  var s=A.liveStreak(p),dots=h("span",{class:"t2-dots","aria-hidden":"true"});for(var j=0;j<7;j++)dots.appendChild(h("i",{class:j<Math.min(7,s)?"d":""}));
  var J=A.hooks.routes.journey,days=(p.log||[]).reduce(function(m,l){if(l&&l.date)m[l.date]=1;return m},{}),nd=Object.keys(days).length;
  var row=h("section",{class:"t2-tiles","aria-label":"Progress at a glance"},
    h("div",{class:"t2-tile"},h("span",{class:"t2-ti flame",html:svg(I.flame)}),h("div",{class:"t2-tv num",text:String(s)}),h("div",{class:"t2-tk",text:s===1?"day streak":"day streak"}),dots),
    h("div",{class:"t2-tile",role:"img","aria-label":st.pctWords.toFixed(1)+" percent of the Bible read"},h("span",{class:"t2-ti",html:svg(I.book)}),h("div",{class:"t2-tv num",text:st.pctWords.toFixed(st.pctWords>=10?0:1)+"%"}),h("div",{class:"t2-tk",text:"of the Bible"}),
      h("span",{class:"t2-tbar","aria-hidden":"true"},h("i",{style:"width:"+Math.max(st.wordsRead?3:0,st.pctWords).toFixed(1)+"%"}))),
    h("a",{class:"t2-tile link",href:J?"#/journey":"#/past","aria-label":"Your journey"},h("span",{class:"t2-ti",html:svg(I.path)}),h("div",{class:"t2-tv num",text:String(st.booksDone)}),h("div",{class:"t2-tk",text:st.booksDone===1?"book done":"books done"}),h("span",{class:"t2-tgo",html:"Journey"+svg(I.chev)})));
  var open=!!S().settings.todayDetails,det=h("div",{id:"t2Details",class:"t2-det"});det.hidden=!open;
  var btn=h("button",{class:"t2-dbtn","aria-expanded":String(open),"aria-controls":"t2Details"},h("span",{text:"Progress details"}),h("span",{class:"t2-dchev",html:svg(I.down)}));
  btn.onclick=function(){open=!open;det.hidden=!open;btn.setAttribute("aria-expanded",String(open));S().settings.todayDetails=open;A.save();if(open&&!det.firstChild)det.appendChild(A.gauges(st,c,p))};
  if(open)det.appendChild(A.gauges(st,c,p));
  return [row,btn,det]}

function pastCard(p){var past=(p.log||[]).filter(function(l){return l}).slice(-3).reverse();if(!past.length)return null;
  return h("section",{class:"t2-past"},h("div",{class:"t2-sh"},h("h3",{text:"Past readings"}),h("a",{href:"#/past",text:"See all"})),
    h("div",{class:"list"},past.map(function(l){var r=A.reading(l.idx);return h("a",{href:"#/c/"+l.idx},h("span",{},r.ref,h("div",{class:"m",text:r.title})),h("span",{class:"r",text:l.date?A.short(l.date):""}))})))}

function hookCards(p,c){var out=[];
  A.hooks.today.forEach(function(f){try{var el=f(p,c);if(!el||el.nodeType!==1)return;
    // The Journey tile above already links to the journey; keep only the card's highlights link.
    if(el.classList.contains("xj-todaycard")){var jl=el.querySelector(".xj-jlink");if(jl)jl.remove();if(!el.querySelector("a,button"))return}
    el.classList.add("t2-hook");out.push(el)}catch(e){console.error(e)}});
  return out.length?h("div",{class:"t2-hooks"},out):null}

// ---------- Verse for today ----------
// One verse a day from js/today-verses.js, chosen by the date in America/Los_Angeles,
// in the reader's translation (BSB when that translation lacks the book).
function mod(a,n){return ((a%n)+n)%n}
function dailyVerse(){var V=window.TodayVerses;if(!V||!V.REFS||!V.REFS.length)return null;
  var n=dayDiff("2026-01-01",A.laDate()),ref=V.REFS[mod(n,V.REFS.length)],m=/^(\d+)\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(ref);if(!m)return null;
  var enc=V.ENC&&V.ENC.length&&mod(n,3)!==2?V.ENC[mod(n*7,V.ENC.length)]:null;
  return {canon:+m[1],ch:+m[2],v1:+m[3],v2:+(m[4]||m[3]),enc:enc}}
var SUPER=/^[^.?!]{0,110}\b(choirmaster|Psalm|song|Maskil|Miktam|Michtam|David|Solomon|Asaph|Korah|Ethan|Moses|ascents|Alamoth|Sabbath|Shiggaion|Gittith|Sheminith|Jeduthun)\b[^.?!]*\.\s+/;
function tidy(t,canon,v){t=String(t||"");if(canon===19&&v===1){var k=0;while(SUPER.test(t)&&k++<3)t=t.replace(SUPER,"")}
  return window.Extras&&Extras.cleanText?Extras.cleanText(t):t.replace(/[\[\]¶]/g,"").replace(/\s*\u2014\s*/g," \u2013 ").trim()}
function refLabel(d){return (d.canon===19?"Psalm":A.CANON[d.canon-1])+" "+d.ch+":"+d.v1+(d.v2>d.v1?"-"+d.v2:"")}
function verseCard(){var d=dailyVerse();if(!d)return null;
  var code=A.trAvail(S().settings.tr,d.canon)?S().settings.tr:"BSB";
  var keys=[];for(var v=d.v1;v<=d.v2;v++)keys.push(A.vkey(d.canon,d.ch,v));
  function saved(){return keys.every(function(k){return S().hl[k]})}
  var text=h("a",{class:"t2-vtext",href:"#/bible/"+d.canon+"/"+d.ch+"/"+d.v1,"aria-label":"Open "+refLabel(d)+" in the Bible"},
    h("span",{class:"t2-vskel","aria-hidden":"true"},h("i"),h("i"),h("i",{class:"s"})));
  var refEl=h("span",{class:"t2-vref",text:refLabel(d)});
  var saveBtn=h("button",{class:"t2-vbtn","aria-pressed":String(saved())});
  function drawSave(){var on=saved();saveBtn.setAttribute("aria-pressed",String(on));saveBtn.innerHTML=svg(on?I.heartF:I.heart)+"<span>"+(on?"Saved":"Save")+"</span>";saveBtn.setAttribute("aria-label",on?"Saved to your highlights. Tap to remove.":"Save to your highlights")}
  saveBtn.onclick=function(){var on=saved();keys.forEach(function(k){if(on)delete S().hl[k];else if(!S().hl[k])S().hl[k]="gold"});A.save();drawSave();A.toast(on?"Removed from your highlights.":"Saved to your highlights.")};
  drawSave();
  var card=h("section",{class:"t2-verse","aria-label":"Verse for today"},
    h("div",{class:"t2-vtop"},h("span",{class:"t2-veb",html:svg(I.spark)+"<span>Verse for today</span>"})),
    window.Art?h("span",{class:"t2-vq","aria-hidden":"true",html:Art.ornament("quote")}):null,
    text,
    h("div",{class:"t2-vfoot"},refEl,h("span",{class:"t2-vact"},
      window.Extras&&Extras.shareVerse?h("button",{class:"t2-vbtn","aria-label":"Share as image",onclick:function(){Extras.shareVerse(d.canon,d.ch,d.v1,code,d.v2>d.v1?d.v2:undefined)},html:svg(I.share)+"<span>Share</span>"}):null,
      saveBtn)),
    d.enc?h("p",{class:"t2-venc",text:d.enc}):null);
  function load(c){return A.chapterVerses(c,d.canon,d.ch).then(function(vs){var t=(vs||[]).filter(function(x){return x.n>=d.v1&&x.n<=d.v2}).map(function(x){return tidy(x.t,d.canon,x.n)}).join(" ");if(!t)throw new Error("empty");return {t:t,code:c}})}
  load(code).catch(function(){return code==="BSB"?Promise.reject():load("BSB")}).then(function(r){
    text.textContent="";text.appendChild(h("span",{class:"t2-vt",text:r.t}));var tr=(A.TRMAP()[r.code]||{}).short||r.code;refEl.textContent=refLabel(d)+" · "+tr;code=r.code},
    function(){text.textContent="";text.appendChild(h("span",{class:"t2-vt off",text:"Today's verse is "+refLabel(d)+". Its words appear here once the app has been online and saved the Bible text."}))});
  return card}

// ---------- The whole Bible, finished ----------
function finished(p,st,doneToday){
  var days={};(p.log||[]).forEach(function(l){if(l&&l.date)days[l.date]=1});var nd=Object.keys(days).length;
  var sky=h("div",{class:"t2-sky","aria-hidden":"true"});
  for(var i=0;i<26;i++){var x=(i*37.7)%100,y=(i*53.3)%100,d=(i%7)*.45;sky.appendChild(h("i",{style:"left:"+x.toFixed(1)+"%;top:"+y.toFixed(1)+"%;animation-delay:"+d.toFixed(2)+"s;"+(i%3?"":"width:4px;height:4px")}))}
  return h("section",{class:"t2-fin","aria-label":"You have read the whole Bible"},sky,
    window.Art?h("div",{class:"t2-finorn",html:Art.ornament("chapter")}):null,
    h("div",{class:"t2-tag",text:"Genesis to Revelation"}),
    h("h2",{text:"You have read the whole Bible"}),
    h("p",{class:"t2-finp",text:"Every one of the 516 readings and all 66 books – about "+A.fmt(Math.round(st.totalWords/1000)*1000)+" words of Scripture. What a gift to have walked the whole story of God's faithfulness, from the garden to the city where He makes all things new."}),
    h("blockquote",{class:"t2-finq"},"“Well done, good and faithful servant.”",h("small",{text:"Matthew 25:21"})),
    h("div",{class:"t2-finstats"},
      h("div",{},h("b",{class:"num",text:"66"}),h("span",{text:"books"})),
      h("div",{},h("b",{class:"num",text:"516"}),h("span",{text:"readings"})),
      nd?h("div",{},h("b",{class:"num",text:A.fmt(nd)}),h("span",{text:"reading days"})):h("div",{},h("b",{class:"num",text:String(p.best||0)}),h("span",{text:"best streak"}))),
    h("div",{class:"t2-two"},
      h("a",{class:"btn gold",href:A.hooks.routes.journey?"#/journey":"#/past",text:"See your journey"}),
      h("a",{class:"btn ghost",href:A.hooks.routes.highlights?"#/highlights":"#/notes",text:A.hooks.routes.highlights?"Your highlights":"Your notes"})),
    doneToday?h("button",{class:"t2-link",style:"align-self:center",onclick:A.undo,text:"Undo the last reading"}):null)}

// ---------- Today ----------
function render(app,p,c,st){
  var today=A.laDate(),log=p.log||[],lastLog=log.length?log[log.length-1]:null;
  var doneToday=!!(lastLog&&lastLog.date===today),todayDone=log.filter(function(l){return l&&l.date===today});
  var behind=!doneToday&&c&&p.lastDate&&dayDiff(p.lastDate,today)>=3;
  add(app,A.hero(c,c?(c.testament==="NT"?"New Testament":"Old Testament")+" · Book "+c.bookNo+" of 66":"All 66 books"));
  add(app,h("div",{class:"t2-greet"},h("div",{},h("div",{class:"t2-hi",text:greeting()}),h("div",{class:"t2-date",text:longToday()})),
    h("button",{class:"t2-new","aria-label":"What's new in the app",title:"What's new",html:svg(I.spark),onclick:function(){open()}})));
  if(doneToday&&S().settings.doneHidden!==lastLog.at&&c)add(app,doneNote(p,lastLog,todayDone));
  if(!c){add(app,finished(p,st,doneToday));add(app,verseCard());add(app,tiles(p,st,null));add(app,pastCard(p));add(app,hookCards(p,null));A.backupNudge();maybeShow();return}
  var mode=doneToday?"ahead":behind?"behind":"today";
  // The reading comes first; once it's done, the verse leads and the get-ahead card follows.
  if(mode==="ahead"){add(app,verseCard());add(app,readingCard(c,mode,todayDone))}
  else{add(app,readingCard(c,mode,todayDone));add(app,verseCard())}
  add(app,commentary(c,mode,todayDone));
  add(app,tiles(p,st,c));
  add(app,pastCard(p));
  add(app,hookCards(p,c));
  A.backupNudge();
  maybeShow()}
A.hooks.todayView=render;

// ---------- What's new ----------
function goSoon(hash,after){close();A.go(hash);if(after)setTimeout(after,350)}
function scrollToCard(title){var hs=document.querySelectorAll("main section.card h3");for(var i=0;i<hs.length;i++){if(hs[i].textContent.trim()===title){var s=hs[i].closest("section");s.scrollIntoView({block:"start",behavior:still()?"auto":"smooth"});s.classList.add("t2-flash");setTimeout(function(){s.classList.remove("t2-flash")},1800);return}}}
function curIdx(){var p=S().progress;return p?Math.min(p.idx,515):0}
var CARDS=[
  {id:"pages",title:"Read page by page",text:"Swipe up to turn the page, one screen at a time. Tap the middle of the page for controls, and press and hold a verse to highlight it, add a note or share it.",
    art:'<div class="wa-phone"><div class="wa-pg p1"><i></i><i></i><i></i><i class=s></i><i></i><i></i></div><div class="wa-pg p2"><b></b><i></i><i></i><i class=s></i><i></i></div></div><div class="wa-finger"></div>',
    go:function(){goSoon(readHref(curIdx()))}},
  {id:"look",title:"Make it yours",text:"Tap Aa to choose Sepia, Paper, Night and more, pick a font and text size and set the spacing. You can dress the whole app in your theme too.",
    art:'<div class="wa-look"><span class="t-night">Aa</span><span class="t-sepia">Aa</span><span class="t-paper">Aa</span><span class="t-sage">Aa</span></div>',
    go:function(){close();if(window.Appearance&&Appearance.openPanel)Appearance.openPanel(function(){});else A.go("#/more")}},
  {id:"voice",title:"A voice that works on silent",text:"The offline voice reads any translation with no connection, keeps going when the screen locks and plays even with the silent switch on. Download it once in More.",
    art:'<div class="wa-voice"><span class="wa-spk">'+svg(I.speaker)+'</span><span class="wa-wave">'+new Array(15).join("<i></i>")+'</span></div>',
    go:function(){goSoon("#/more",function(){scrollToCard("Offline voice")})}},
  {id:"journey",title:"Your journey and the Bible map",text:"See your reading days on a calendar, your streaks and pace, and a map of all 66 books that fills with gold as you read.",
    art:'<div class="wa-map">'+(function(){var s="";for(var i=0;i<33;i++)s+='<i class="'+(i<13?"d":i===13?"c":"")+'" style="animation-delay:'+(i<14?(i*.12).toFixed(2):0)+'s"></i>';return s})()+'</div>',
    go:function(){goSoon(A.hooks.routes.journey?"#/journey":"#/past")}},
  {id:"share",title:"Share a verse as an image",text:"Press and hold a verse and choose Share as image. Pick a design, and send a beautiful card in Messages or save it to Photos.",
    art:'<div class="wa-share"><div class="wa-card"><span class="wa-q">“</span><i></i><i></i><i class=s></i><b></b></div><span class="wa-arrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M6 12v7h12v-7"/></svg></span></div>',
    go:function(){close();if(window.Extras&&Extras.shareVerse){var code=A.trAvail(S().settings.tr,43)?S().settings.tr:"BSB";Extras.shareVerse(43,3,16,code)}else A.go("#/bible/43/3/16")}},
  {id:"hl",title:"All your highlights",text:"Every verse you highlight is gathered in one place, by book and by color, so you can come back to the words that spoke to you.",
    art:'<div class="wa-hl"><p><i></i><mark class=g></mark><i></i></p><p><i class=s></i><i></i></p><p><mark class=b></mark><i></i></p><p><i></i><mark class=r></mark></p></div>',
    go:function(){goSoon(A.hooks.routes.highlights?"#/highlights":"#/notes")}}];

// Bump TOUR when the cards change: the tour then shows once more after the next update.
var TOUR="2026-12-pages";
var W=null;
function open(){if(W)return;A.closeSheet();
  var ver=window.APP_VERSION||"",p=S().progress,veteran=!!(p&&(p.log||[]).some(function(l){return l&&l.date}));
  var track=h("div",{class:"wn-track",role:"group","aria-label":"Features"}),dots=h("div",{class:"wn-dots","aria-hidden":"true"});
  CARDS.forEach(function(cd,i){
    add(track,h("section",{class:"wn-card wn-"+cd.id,role:"group","aria-roledescription":"slide","aria-label":(i+1)+" of "+CARDS.length+": "+cd.title},
      h("div",{class:"wn-art","aria-hidden":"true",html:cd.art}),
      h("h2",{text:cd.title}),h("p",{text:cd.text}),
      h("button",{class:"btn ghost small wn-try",onclick:function(){cd.go()},text:"Try it"})));
    dots.appendChild(h("i",{class:i?"":"on"}))});
  var next=h("button",{class:"btn gold wn-next",text:"Next"}),skip=h("button",{class:"wn-skip",onclick:close,text:"Skip"});
  var panel=h("div",{class:"wn-panel",tabindex:"-1"},
    h("div",{class:"wn-top"},h("div",{class:"wn-eyebrow",text:veteran?"What's new"+(ver?" in "+ver:""):"A quick tour"}),skip),
    track,dots,next);
  var root=h("div",{class:"wn",role:"dialog","aria-modal":"true","aria-label":veteran?"What's new":"A quick tour"},h("div",{class:"wn-bg",onclick:close}),panel);
  var at=0;function cur(){return Math.round(track.scrollLeft/Math.max(1,track.clientWidth))}
  function sync(){at=Math.max(0,Math.min(CARDS.length-1,cur()));Array.prototype.forEach.call(dots.children,function(d,i){d.className=i===at?"on":""});
    next.textContent=at===CARDS.length-1?"Done":"Next";skip.style.visibility=at===CARDS.length-1?"hidden":""}
  function goTo(i){track.scrollTo({left:i*track.clientWidth,behavior:still()?"auto":"smooth"})}
  track.addEventListener("scroll",function(){sync()},{passive:true});
  next.onclick=function(){if(at>=CARDS.length-1)close();else goTo(at+1)};
  W={root:root,prev:document.activeElement,key:function(e){if(e.key==="Escape"){e.preventDefault();close()}else if(e.key==="ArrowRight"){e.preventDefault();goTo(Math.min(CARDS.length-1,at+1))}else if(e.key==="ArrowLeft"){e.preventDefault();goTo(Math.max(0,at-1))}}};
  document.addEventListener("keydown",W.key,true);
  document.body.appendChild(root);
  S().settings.seenVersion=ver;S().settings.seenTour=TOUR;A.save();
  setTimeout(function(){try{panel.focus({preventScroll:true})}catch(e){}},30)}
function close(){if(!W)return;var w=W;W=null;document.removeEventListener("keydown",w.key,true);
  if(still())w.root.remove();else{w.root.classList.add("out");setTimeout(function(){w.root.remove()},220)}
  if(w.prev&&w.prev.focus&&document.contains(w.prev))try{w.prev.focus({preventScroll:true})}catch(e){}}
function due(){var st=S().settings,ver=window.APP_VERSION||"";return st.seenTour!==TOUR&&st.seenVersion!==ver}
function maybeShow(){if(W||!due())return;
  setTimeout(function(){var r=(location.hash||"#/today").replace(/^#\/?/,"").split(/[/?]/)[0]||"today";
    if(r==="today"&&!document.querySelector(".sheet")&&!W&&due())open()},700)}
window.addEventListener("hashchange",function(){if(W&&!/^#\/?(today)?$/.test(location.hash))close()});
window.WhatsNew={open:open,close:close};
})();
