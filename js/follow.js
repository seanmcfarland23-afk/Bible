/* Follow along: keeps the verse being read in view while listening.
   - Phone and offline voices: app.js calls BibleApp.hooks.follow(el) for each verse.
   - Recorded narration (chapter MP3s, no verse timing): each verse's start is estimated
     from its share of the chapter's letters, scaled to the recording's length.
   Scrolling or swiping by hand pauses following for a few seconds; a "Follow along"
   pill jumps back. In Pages the page turns; in the scroll reader the verse sits about
   a third of the way down the screen. */
(function(){
"use strict";
var A=window.BibleApp;if(!A)return;
var PAUSE=5000,userAt=0,pill=null,lastEl=null,pillT=null;
function main(){return document.getElementById("app")}
function inPager(el){return !!(el&&el.closest&&el.closest(".pager"))}
function pagerState(){return window.Pager&&Pager.state&&Pager.state()}
function touchedAt(el){var P=pagerState();return inPager(el)&&P?Math.max(P.userAt||0,userAt):userAt}
function smooth(){return !(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)}
function speakingEl(){return document.querySelector("[data-v].speaking")||(lastEl&&lastEl.isConnected?lastEl:null)}
function inView(el){if(!el||!el.isConnected)return true;
  if(inPager(el)){var P=pagerState(),pg=el.closest(".pg");return !P||!P.pages[P.cur]||P.pages[P.cur].el===pg}
  var m=main();if(!m)return true;var mr=m.getBoundingClientRect(),r=el.getBoundingClientRect();return r.bottom>mr.top+60&&r.top<mr.bottom-90}

function follow(el,force){if(!el)return;lastEl=el;
  if(!force&&Date.now()-touchedAt(el)<PAUSE){if(!inView(el))showPill();return}
  hidePill();
  if(inPager(el)){var P=pagerState();if(force&&P)P.userAt=0;el.scrollIntoView();return}
  var m=main();if(!m||!m.contains(el)){el.scrollIntoView({block:"center",behavior:smooth()?"smooth":"auto"});return}
  // About a third of the way down the visible text (below the sticky top bar).
  var mr=m.getBoundingClientRect(),r=el.getBoundingClientRect(),bar=m.querySelector(".rbar"),top=bar?Math.max(mr.top,bar.getBoundingClientRect().bottom):mr.top;
  var want=top+(mr.bottom-top)*.3;if(!force&&Math.abs(r.top-want)<28)return;
  m.scrollTo({top:Math.max(0,m.scrollTop+(r.top-want)),behavior:smooth()?"smooth":"auto"})}
A.hooks.follow=function(el){follow(el,false)};

// ----- "Follow along" pill -----
function playing(){return document.body.classList.contains("playing")}
function showPill(){if(!playing())return;
  if(!pill){pill=A.h("button",{class:"follow-pill",type:"button","aria-label":"Follow along with the reading",onclick:function(){var e=speakingEl();userAt=0;var P=pagerState();if(P)P.userAt=0;hidePill();if(e)follow(e,true)}});document.body.appendChild(pill)}
  var e=speakingEl(),up=false;if(e&&!inPager(e)){var m=main();if(m)up=e.getBoundingClientRect().top<m.getBoundingClientRect().top}
  else if(e){var P=pagerState(),pg=e.closest(".pg");if(P)up=P.pages.findIndex(function(p){return p.el===pg})<P.cur}
  pill.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(up?"M6 15l6-6 6 6":"M6 9l6 6 6-6")+'"/></svg>Follow along';
  pill.hidden=false;clearInterval(pillT);pillT=setInterval(function(){if(!playing()||!speakingEl())hidePill()},1000)}
function hidePill(){if(pill)pill.hidden=true;clearInterval(pillT)}
function manual(e){var t=e.target;if(!t||!t.closest)return;if(t.closest("#app")||t.closest(".pg-scroller"))userAt=Date.now()}
["touchmove","wheel"].forEach(function(ev){document.addEventListener(ev,manual,{passive:true,capture:true})});
document.addEventListener("keydown",function(e){if(/^(ArrowUp|ArrowDown|PageUp|PageDown| )$/.test(e.key))userAt=Date.now()},true);
document.addEventListener("scroll",function(){if(!playing()||Date.now()-touchedAt(speakingEl())>1500)return;var e=speakingEl();if(e&&!inView(e))showPill();else if(e)hidePill()},true);

// ----- Recorded narration: estimated verse timing -----
var LEAD=2.6,TAIL=1.2,rec={b:0,c:0,d:0,starts:null,keys:null,cur:null};
function weight(t){t=String(t||"").replace(/[\[\]¶]/g,"");return t.length+6+3*(t.match(/[.;:?!]/g)||[]).length+(t.match(/,/g)||[]).length}
function build(it,d){rec={b:it.b,c:it.c,d:d,starts:null,keys:null,cur:null};
  A.chapterVerses("BSB",it.b,it.c).then(function(vs){if(rec.b!==it.b||rec.c!==it.c||!vs)return;
    var w=vs.map(function(v){return v.t?weight(v.t):0}),tot=w.reduce(function(a,b){return a+b},0)||1,lead=Math.min(LEAD,d*.05),span=Math.max(1,d-lead-TAIL),acc=0;
    rec.starts=[];rec.keys=[];vs.forEach(function(v,i){if(!v.t)return;rec.starts.push(lead+span*acc/tot);rec.keys.push(it.b+"."+it.c+"."+v.n);acc+=w[i]});tick()})}
function clearRec(){if(rec.cur){document.querySelectorAll(".speaking").forEach(function(e){e.classList.remove("speaking")});rec.cur=null}}
function mark(k){document.querySelectorAll(".speaking").forEach(function(e){if(e.getAttribute("data-v")!==k)e.classList.remove("speaking")});
  var els=document.querySelectorAll('[data-v="'+k+'"]');Array.prototype.forEach.call(els,function(e){e.classList.add("speaking")});if(els[0])follow(els[0],false)}
function tick(){var R=window.Recorded,au=R&&R.audio,it=R&&R.current&&R.current();if(!it){clearRec();return}
  var d=au.duration;if(!isFinite(d)||!d)return;
  if(rec.b!==it.b||rec.c!==it.c||Math.abs(rec.d-d)>.5){build(it,d);return}
  if(!rec.starts)return;
  var t=au.currentTime,i=-1;for(var j=0;j<rec.starts.length&&rec.starts[j]<=t;j++)i=j;
  if(i<0){clearRec();return}
  var k=rec.keys[i];
  // Also re-mark when the text was re-drawn (page change, re-measure).
  if(k!==rec.cur||!document.querySelector('[data-v="'+k+'"].speaking')){rec.cur=k;mark(k)}}
function hookAudio(){var R=window.Recorded;if(!R||!R.audio)return;var au=R.audio;
  ["timeupdate","seeked","loadedmetadata","playing"].forEach(function(ev){au.addEventListener(ev,tick)});
  ["pause","ended","emptied"].forEach(function(ev){au.addEventListener(ev,function(){setTimeout(function(){if(!(window.Recorded&&Recorded.current()))clearRec()},60)})})}
hookAudio();
window.Follow={follow:function(el){follow(el,true)},timing:function(){return rec}};
})();
