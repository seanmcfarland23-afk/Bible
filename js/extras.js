/* Extras: share a verse as an image, the Journey page (calendar, streaks, pace, Bible map)
   and the Highlights collection. Everything personal stays in localStorage via BibleApp. */
(function(){
"use strict";
var A=window.BibleApp;if(!A)return;
var h=A.h,add=A.add,CANON=A.CANON;

// ---------- Shared helpers ----------
function S(){return A.state()}
function P(){return A.plan()}
function addDays(ymd,n){var p=ymd.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2]+n)).toISOString().slice(0,10)}
function dow(ymd){var p=ymd.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2])).getUTCDay()}
function dayDiff(a,b){var x=a.split("-").map(Number),y=b.split("-").map(Number);return Math.round((Date.UTC(y[0],y[1]-1,y[2])-Date.UTC(x[0],x[1]-1,x[2]))/864e5)}
function longDate(ymd){if(!ymd)return "";var p=ymd.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2])).toLocaleDateString("en-US",{timeZone:"UTC",weekday:"long",month:"long",day:"numeric",year:"numeric"})}
function niceDate(ymd){if(!ymd)return "";var p=ymd.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2])).toLocaleDateString("en-US",{timeZone:"UTC",month:"short",day:"numeric",year:"numeric"})}
function monthName(ymd){var p=ymd.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,1)).toLocaleDateString("en-US",{timeZone:"UTC",month:"short"})}
function plural(n,w,ws){return A.fmt(n)+" "+(n===1?w:(ws||w+"s"))}
function hm(min){min=Math.round(min);if(min<60)return min+" min";var hh=Math.floor(min/60),m=min%60;return hh+" h"+(m?" "+m+" min":"")}
function bookTitle(canon,ch){return canon===19?"Psalm":CANON[canon-1]}
function setTab(name){document.querySelectorAll("nav.tabs a").forEach(function(a){a.classList.toggle("on",a.dataset.tab===name)})}
function svgI(path,cls){return '<svg viewBox="0 0 24 24" aria-hidden="true"'+(cls?' class="'+cls+'"':'')+'>'+path+'</svg>'}
var ICON={
  share:'<path d="M12 15V3M7.5 7.5L12 3l4.5 4.5"/><path d="M5 11v9h14v-9"/>',
  image:'<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5.5-5 4 3.5 2.5-2 4.5 3.5"/>',
  path:'<path d="M5 20c0-6 14-4 14-10 0-3-3-5-6-5"/><circle cx="5" cy="20" r="1.6"/><circle cx="13" cy="5" r="1.6"/>',
  hl:'<path d="M14 4l6 6-9 9H5v-6z"/><path d="M4 21h16"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>'};

// Commentary index (which readings have published commentary). Network first, then cache.
var commIx=null;
function commIndex(){if(commIx)return Promise.resolve(commIx);var url="data/commentary/index.json";
  return fetch(url,{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(){
    return window.caches?caches.open("commentary-v1").then(function(c){return c.match(url)}).then(function(r){return r?r.json():null}):null})
    .then(function(ix){commIx=(ix&&ix.readings)||{};return commIx}).catch(function(){return {}})}

// ---------- Verse text clean-up for images ----------
// Curly quotes, en dashes with spaces (never the em dash), plain hyphens inside names and ranges.
function cleanText(t){
  t=String(t||"").replace(/[\[\]*¶]/g,"").replace(/`/g,"\u2018");
  t=t.replace(/(\w)\u2013(?=\w)/g,"$1-");                // Tubal–cain, Beth–el → hyphen
  t=t.replace(/\s*(?:\u2014|--)\s*/g," \u2013 ");          // em dash or -- → spaced en dash
  t=t.replace(/(^|[\s(\[{\u2018\u201c\u2013-])"/g,"$1\u201c").replace(/"/g,"\u201d");
  t=t.replace(/(^|[\s(\[{\u201c\u2013-])'/g,"$1\u2018").replace(/'/g,"\u2019");
  t=t.replace(/\s+/g," ").trim();
  t=t.replace(/ \u2013 /g,"\u00a0\u2013 ");               // never start a line with a dash
  t=t.replace(/^\u2013\s*/,"").replace(/\s*\u00a0\u2013$/,"\u2026");
  return t}

// ---------- Card designs ----------
function rng(seed){var s=seed>>>0||1;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function lin(ctx,x0,y0,x1,y1,stops){var g=ctx.createLinearGradient(x0,y0,x1,y1);stops.forEach(function(s){g.addColorStop(s[0],s[1])});return g}
function rad(ctx,x,y,r0,r1,stops){var g=ctx.createRadialGradient(x,y,r0,x,y,r1);stops.forEach(function(s){g.addColorStop(s[0],s[1])});return g}
function hills(ctx,W,H,base,amp,color,seed){var r=rng(seed);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,H);
  var y0=base+r()*amp-amp/2;ctx.lineTo(0,y0);var n=4,px=0,py=y0;
  for(var i=1;i<=n;i++){var x=W*i/n,y=base+(r()-.5)*amp;ctx.bezierCurveTo(px+(x-px)*.45,py,px+(x-px)*.55,y,x,y);px=x;py=y}
  ctx.lineTo(W,H);ctx.closePath();ctx.fill()}
function hexA(hex,a){var n=parseInt(hex.slice(1),16);return "rgba("+(n>>16&255)+","+(n>>8&255)+","+(n&255)+","+a+")"}
function mix(a,b,t){var x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);function c(s){return Math.round(((x>>s)&255)*(1-t)+((y>>s)&255)*t)}return "rgb("+c(16)+","+c(8)+","+c(0)+")"}

var DESIGNS=[
  {id:"night",name:"Night",fg:"#f6f1e4",accent:"#c9a24a",ref:"#f0d996",swatch:"linear-gradient(160deg,#16305e,#070f21)",
    bg:function(ctx,W,H){
      ctx.fillStyle=lin(ctx,0,0,0,H,[[0,"#0d1d40"],[.6,"#0a1733"],[1,"#060d1d"]]);ctx.fillRect(0,0,W,H);
      ctx.fillStyle=rad(ctx,W*.5,H*.86,0,W*.8,[[0,"rgba(201,162,74,.28)"],[.5,"rgba(201,162,74,.06)"],[1,"rgba(201,162,74,0)"]]);ctx.fillRect(0,0,W,H);
      var r=rng(7),n=Math.round(W*H/5200);
      for(var i=0;i<n;i++){var x=r()*W,y=r()*H*.8,s=r(),a=.15+.6*r()*(1-y/(H*.95));
        ctx.fillStyle="rgba(246,241,228,"+a.toFixed(3)+")";ctx.beginPath();ctx.arc(x,y,s<.93?.8+s*1.3:2.4,0,6.283);ctx.fill();
        if(s>.985){ctx.fillStyle=rad(ctx,x,y,0,14,[[0,"rgba(240,217,150,.5)"],[1,"rgba(240,217,150,0)"]]);ctx.fillRect(x-14,y-14,28,28)}}
      hills(ctx,W,H,H*.865,H*.05,"#0e1f42",3);
      hills(ctx,W,H,H*.91,H*.04,"#081329",11);
      hills(ctx,W,H,H*.955,H*.03,"#050b19",5)}},
  {id:"parchment",name:"Parchment",fg:"#3b2a14",accent:"#8a5a1c",ref:"#6e4a1a",swatch:"linear-gradient(160deg,#f6ead0,#d9c193)",
    bg:function(ctx,W,H){
      ctx.fillStyle="#ecdcb6";ctx.fillRect(0,0,W,H);
      ctx.fillStyle=rad(ctx,W*.5,H*.45,W*.1,W*.95,[[0,"rgba(250,242,222,.95)"],[.55,"rgba(240,226,193,.4)"],[1,"rgba(150,105,50,.38)"]]);ctx.fillRect(0,0,W,H);
      var r=rng(21),n=Math.round(W*H/260);
      for(var i=0;i<n;i++){ctx.fillStyle=r()<.5?"rgba(120,80,30,.07)":"rgba(255,250,235,.10)";ctx.fillRect(r()*W,r()*H,1+r()*2.2,1+r()*2.2)}
      for(i=0;i<26;i++){ctx.strokeStyle="rgba(120,80,30,.045)";ctx.lineWidth=1+r()*2;ctx.beginPath();var y=r()*H;ctx.moveTo(0,y);ctx.bezierCurveTo(W*.3,y+(r()-.5)*40,W*.7,y+(r()-.5)*40,W,y+(r()-.5)*30);ctx.stroke()}
      ctx.strokeStyle="rgba(138,90,28,.55)";ctx.lineWidth=3;ctx.strokeRect(46,46,W-92,H-92);
      ctx.lineWidth=1.2;ctx.strokeRect(60,60,W-120,H-120)}},
  {id:"paper",name:"Paper",fg:"#1d2433",accent:"#b08a35",ref:"#5b6478",swatch:"linear-gradient(160deg,#ffffff,#ece9e1)",
    bg:function(ctx,W,H){
      ctx.fillStyle=lin(ctx,0,0,0,H,[[0,"#ffffff"],[1,"#f5f2ea"]]);ctx.fillRect(0,0,W,H);
      ctx.fillStyle="#c9a24a";ctx.fillRect(0,0,W,10)}},
  {id:"motif",name:"Book colour",fg:"#ffffff",accent:"#ffffff",ref:"rgba(255,255,255,.86)",swatch:null,
    bg:function(ctx,W,H,info){var c=info.accent||"#6f8fd0";
      ctx.fillStyle=lin(ctx,0,0,W*.6,H,[[0,mix(c,"#ffffff",.12)],[.55,mix(c,"#0f1f3d",.45)],[1,"#0b1631"]]);ctx.fillRect(0,0,W,H);
      var r=rng(13);
      for(var i=0;i<14;i++){var x=r()*W,y=r()*H,rr=60+r()*240;ctx.fillStyle=rad(ctx,x,y,0,rr,[[0,"rgba(255,255,255,"+(.05+r()*.09).toFixed(3)+")"],[1,"rgba(255,255,255,0)"]]);ctx.fillRect(x-rr,y-rr,rr*2,rr*2)}
      ctx.fillStyle=lin(ctx,0,H*.55,0,H,[[0,"rgba(7,15,33,0)"],[1,"rgba(7,15,33,.45)"]]);ctx.fillRect(0,0,W,H)}},
  {id:"dusk",name:"Dusk",fg:"#fff8ec",accent:"#ffd9a0",ref:"#ffe6c2",swatch:"linear-gradient(180deg,#221a4a,#6b3466 55%,#e0824a)",
    bg:function(ctx,W,H){
      ctx.fillStyle=lin(ctx,0,0,0,H,[[0,"#120f30"],[.35,"#2b1e52"],[.6,"#6b3466"],[.76,"#c8604a"],[.86,"#efa25e"],[1,"#f6c27e"]]);ctx.fillRect(0,0,W,H);
      ctx.fillStyle=rad(ctx,W*.62,H*.86,0,W*.75,[[0,"rgba(255,226,170,.85)"],[.18,"rgba(255,190,120,.45)"],[.6,"rgba(255,140,90,.08)"],[1,"rgba(255,140,90,0)"]]);ctx.fillRect(0,0,W,H);
      var r=rng(5);for(var i=0;i<70;i++){var y=r()*H*.4;ctx.fillStyle="rgba(255,255,255,"+(.1+.5*r()*(1-y/(H*.4))).toFixed(3)+")";ctx.beginPath();ctx.arc(r()*W,y,.7+r()*1.2,0,6.283);ctx.fill()}
      hills(ctx,W,H,H*.84,H*.08,"rgba(74,36,72,.92)",8);
      hills(ctx,W,H,H*.9,H*.06,"#2c1838",2);
      hills(ctx,W,H,H*.95,H*.04,"#170c20",17);
      ctx.fillStyle=lin(ctx,0,0,0,H*.7,[[0,"rgba(10,8,30,.35)"],[1,"rgba(10,8,30,0)"]]);ctx.fillRect(0,0,W,H)},
    shadow:"rgba(20,10,30,.55)"}];
function design(id){return DESIGNS.find(function(d){return d.id===id})||DESIGNS[0]}

// ---------- Typography on canvas ----------
var SANS="Arial, Helvetica, 'Liberation Sans', sans-serif",SERIF="Georgia, 'Times New Roman', 'Liberation Serif', serif";
function wrap(ctx,words,maxW){var lines=[],cur="";
  for(var i=0;i<words.length;i++){var t=cur?cur+" "+words[i]:words[i];
    if(cur&&ctx.measureText(t).width>maxW){lines.push(cur);cur=words[i]}else cur=t}
  if(cur)lines.push(cur);return lines}
// Greedy wrap, then narrow the measure as far as possible without adding a line: balanced lines.
function balanced(ctx,words,maxW){var base=wrap(ctx,words,maxW),n=base.length;if(n<2)return base;
  var lo=maxW*.45,hi=maxW;for(var k=0;k<14;k++){var mid=(lo+hi)/2;if(wrap(ctx,words,mid).length>n)lo=mid;else hi=mid}
  return wrap(ctx,words,hi)}
function widest(ctx,lines){var m=0;lines.forEach(function(l){m=Math.max(m,ctx.measureText(l).width)});return m}
// Finds the largest size whose balanced lines fit the box; trims with an ellipsis only as a last resort.
function fitText(ctx,text,boxW,boxH,family,maxSize,minSize){var words=text.split(" "),size,lines,lh;
  for(size=maxSize;size>=minSize;size-=2){ctx.font=size+"px "+family;lh=Math.round(size*1.36);lines=balanced(ctx,words,boxW);
    if(lines.length*lh<=boxH&&widest(ctx,lines)<=boxW)return {size:size,lh:lh,lines:lines}}
  size=minSize;ctx.font=size+"px "+family;lh=Math.round(size*1.36);lines=wrap(ctx,words,boxW);
  var max=Math.max(1,Math.floor(boxH/lh));
  if(lines.length>max){lines=lines.slice(0,max);var last=lines[max-1];
    while(last&&ctx.measureText(last+"\u2026").width>boxW)last=last.replace(/\s*\S+$/,"");
    lines[max-1]=(last||"").replace(/[\s,;:.\u2013]+$/,"")+"\u2026"}
  // A word wider than the box (never seen in practice) is squeezed rather than allowed to spill.
  return {size:size,lh:lh,lines:lines,trimmed:true}}
function spaced(ctx,text,cx,y,sp){var w=0,i,ws=[];for(i=0;i<text.length;i++){ws.push(ctx.measureText(text[i]).width);w+=ws[i]+(i<text.length-1?sp:0)}
  var x=cx-w/2;ctx.textAlign="left";for(i=0;i<text.length;i++){ctx.fillText(text[i],x,y);x+=ws[i]+sp}ctx.textAlign="center";return w}

// Draws the card. info: {text, ref, tr, accent, design, square, serif}
function drawCard(cv,info){
  var W=1080,H=info.square?1080:1350,d=design(info.design),ctx;cv.width=W;cv.height=H;ctx=cv.getContext("2d");
  ctx.save();d.bg(ctx,W,H,info);ctx.restore();
  var fam=info.serif?SERIF:SANS,padX=info.square?118:124;
  var top=info.square?150:190,bottom=info.square?H-250:H-330;   // text region; reference and ornament sit inside it
  var refSize=info.square?30:32,orn=46,gap=58,boxW=W-padX*2;
  var boxH=bottom-top-orn-gap-refSize;
  var maxSize=info.text.length<60?84:info.text.length<140?72:64;
  var f=fitText(ctx,info.text,boxW,boxH,fam,maxSize,26);
  var blockH=orn+f.lines.length*f.lh+gap+refSize;
  var y=Math.round(top+(bottom-top-blockH)/2);
  ctx.textAlign="center";ctx.textBaseline="alphabetic";
  // ornament: a short rule with a small diamond
  ctx.fillStyle=d.accent;ctx.globalAlpha=.9;
  ctx.fillRect(W/2-74,y+8,52,2.5);ctx.fillRect(W/2+22,y+8,52,2.5);
  ctx.save();ctx.translate(W/2,y+9);ctx.rotate(Math.PI/4);ctx.fillRect(-6,-6,12,12);ctx.restore();ctx.globalAlpha=1;
  y+=orn;
  if(d.shadow){ctx.shadowColor=d.shadow;ctx.shadowBlur=18;ctx.shadowOffsetY=2}
  ctx.fillStyle=d.fg;ctx.font=f.size+"px "+fam;
  var ascent=f.size*.78+(f.lh-f.size)/2;
  f.lines.forEach(function(l,i){ctx.fillText(l,W/2,y+ascent+i*f.lh,boxW)});
  y+=f.lines.length*f.lh+gap;
  ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.fillStyle=d.ref;ctx.font="bold "+refSize+"px "+SANS;
  var refTxt=info.ref.toUpperCase();
  while(ctx.measureText(refTxt).width+refTxt.length*5>boxW&&refSize>18){refSize-=2;ctx.font="bold "+refSize+"px "+SANS}
  spaced(ctx,refTxt,W/2,y+refSize*.82,5);
  if(info.tr){ctx.font=Math.round(refSize*.78)+"px "+SANS;ctx.globalAlpha=.8;spaced(ctx,info.tr.toUpperCase(),W/2,y+refSize*.82+refSize*1.35,4);ctx.globalAlpha=1}
  return f}

// ---------- Share sheet ----------
var SH_KEY="shareCard";
function prefs(){var s=S().settings;s[SH_KEY]=s[SH_KEY]||{design:"night",square:false,serif:false};return s[SH_KEY]}
function motifOf(canon){var b=P()&&P().books.find(function(x){return x.name===CANON[canon-1]});return b?b.motif:"mountain"}
function shareVerse(canon,ch,v1,code,v2){
  var Sx=S();code=code||Sx.settings.tr||"BSB";if(!A.trAvail(code,canon))code="BSB";
  var tr=A.TRMAP()[code],pr=prefs(),verses=null,end=v2||v1,file=null,busy=0;
  var cv=h("canvas",{class:"xs-cv",role:"img","aria-label":"Preview of the verse image"});
  var wrapEl=h("div",{class:"xs-prev"+(pr.square?" sq":"")},cv);
  var refEl=h("span",{class:"xs-range num"});
  var minus=h("button",{class:"xs-step","aria-label":"One verse fewer",text:"\u2212"}),plus=h("button",{class:"xs-step","aria-label":"Include the next verse",text:"+"});
  var designs=h("div",{class:"xs-designs",role:"radiogroup","aria-label":"Design"});
  DESIGNS.forEach(function(d){var bg=d.swatch||("linear-gradient(160deg,"+(A.ACCENT[motifOf(canon)]||"#6f8fd0")+",#0b1631)");
    designs.appendChild(h("button",{class:"xs-d"+(pr.design===d.id?" on":""),role:"radio","aria-checked":String(pr.design===d.id),"aria-label":d.name,"data-id":d.id,onclick:function(){pr.design=d.id;A.save();
      designs.querySelectorAll(".xs-d").forEach(function(b){var on=b.dataset.id===d.id;b.classList.toggle("on",on);b.setAttribute("aria-checked",String(on))});draw()}},
      h("i",{style:"background:"+bg}),h("span",{text:d.name})))});
  function seg(label,opts,get,set){var g=h("div",{class:"xs-seg",role:"group","aria-label":label});
    opts.forEach(function(o){g.appendChild(h("button",{class:get()===o[0]?"on":"","aria-pressed":String(get()===o[0]),text:o[1],onclick:function(){set(o[0]);A.save();
      g.querySelectorAll("button").forEach(function(b,i){b.classList.toggle("on",opts[i][0]===o[0]);b.setAttribute("aria-pressed",String(opts[i][0]===o[0]))});draw()}}))});return g}
  var shape=seg("Shape",[[false,"Portrait"],[true,"Square"]],function(){return !!pr.square},function(v){pr.square=v;wrapEl.classList.toggle("sq",v)});
  var font=seg("Font",[[false,"Arial"],[true,"Georgia"]],function(){return !!pr.serif},function(v){pr.serif=v});
  var shareBtn=h("button",{class:"btn gold",html:svgI(ICON.share,"xs-ic")+" Share image",onclick:doShare});
  var saveBtn=h("button",{class:"btn plain",text:"Download",onclick:function(){withFile(download)}});
  var note=h("p",{class:"note xs-note",hidden:true});
  A.openSheet(h("h3",{text:"Share as image"}),wrapEl,
    h("div",{class:"xs-ctl"},h("span",{class:"lbl",text:"Verses"}),h("div",{class:"xs-stepper"},minus,refEl,plus)),
    designs,h("div",{class:"xs-ctl two"},shape,font),note,
    h("div",{class:"row"},shareBtn,saveBtn));
  minus.onclick=function(){if(end>v1){end--;draw()}};
  plus.onclick=function(){if(verses&&end<Math.min(verses.length,v1+7)){end++;draw()}};
  function refText(){return bookTitle(canon,ch)+" "+ch+":"+v1+(end>v1?"-"+end:"")}
  function text(){var t=[];for(var n=v1;n<=end;n++){var x=verses.find(function(q){return q.n===n});if(x&&x.t)t.push(x.t)}return cleanText(t.join(" "))}
  function draw(){if(!verses)return;refEl.textContent=refText();minus.disabled=end<=v1;plus.disabled=end>=Math.min(verses.length,v1+7);
    var f=drawCard(cv,{text:text(),ref:refText(),tr:tr.short,design:pr.design,square:!!pr.square,serif:!!pr.serif,accent:A.ACCENT[motifOf(canon)]});
    note.hidden=!f.trimmed;note.textContent=f.trimmed?"This passage is too long to fit in full, so it ends with \u2026 Try fewer verses or the portrait shape.":"";
    file=null;var my=++busy;
    cv.toBlob(function(b){if(my!==busy||!b)return;try{file=new File([b],fileName(),{type:"image/png"})}catch(e){file=b}},"image/png")}
  function fileName(){return (refText().replace(/[: ]+/g,"-")+"-"+tr.short).replace(/[^\w.-]/g,"")+".png"}
  function withFile(fn){if(file)return fn(file);cv.toBlob(function(b){file=b;fn(b)},"image/png")}
  // navigator.share must run inside the tap on iPhone, so the PNG is prepared after each change.
  function doShare(){var f=file;
    if(f&&f instanceof File&&navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f]}).catch(function(e){if(e&&e.name!=="AbortError")download(f)});return}
    withFile(download)}
  function download(b){var a=h("a",{href:URL.createObjectURL(b),download:fileName()});document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},4000);A.toast("Image saved to Downloads.")}
  A.chapterVerses(code,canon,ch).then(function(vs){verses=vs||[];if(!verses.length){note.hidden=false;note.textContent="This verse isn't available offline yet.";return}
    end=Math.min(end,verses.length);draw()}).catch(function(){note.hidden=false;note.textContent="This chapter isn't saved on this phone yet. Open it once while online."})}

// Verse sheet button
A.hooks.verse.push(function(canon,ch,v,code){
  return h("button",{class:"btn plain small",onclick:function(){shareVerse(canon,ch,v.n,code)},html:svgI(ICON.image,"xs-ic sm")+" Share image"})});

window.Extras={shareVerse:shareVerse,drawCard:drawCard,cleanText:cleanText,DESIGNS:DESIGNS};
})();
