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
  {id:"motif",name:"Book color",fg:"#ffffff",accent:"#ffffff",ref:"rgba(255,255,255,.86)",swatch:null,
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

// ---------- Journey: reading history derived from the progress log ----------
var ABBR={"Genesis":"Gen","Exodus":"Exod","Leviticus":"Lev","Numbers":"Num","Deuteronomy":"Deut","Joshua":"Josh","Judges":"Judg","Ruth":"Ruth","1 Samuel":"1 Sam","2 Samuel":"2 Sam","1 Kings":"1 Kgs","2 Kings":"2 Kgs","1 Chronicles":"1 Chr","2 Chronicles":"2 Chr","Ezra":"Ezra","Nehemiah":"Neh","Esther":"Esth","Job":"Job","Psalms":"Ps","Proverbs":"Prov","Ecclesiastes":"Eccl","Song of Solomon":"Song","Isaiah":"Isa","Jeremiah":"Jer","Lamentations":"Lam","Ezekiel":"Ezek","Daniel":"Dan","Hosea":"Hos","Joel":"Joel","Amos":"Amos","Obadiah":"Obad","Jonah":"Jonah","Micah":"Mic","Nahum":"Nah","Habakkuk":"Hab","Zephaniah":"Zeph","Haggai":"Hag","Zechariah":"Zech","Malachi":"Mal","Matthew":"Matt","Mark":"Mark","Luke":"Luke","John":"John","Acts":"Acts","Romans":"Rom","1 Corinthians":"1 Cor","2 Corinthians":"2 Cor","Galatians":"Gal","Ephesians":"Eph","Philippians":"Phil","Colossians":"Col","1 Thessalonians":"1 Thes","2 Thessalonians":"2 Thes","1 Timothy":"1 Tim","2 Timothy":"2 Tim","Titus":"Titus","Philemon":"Phlm","Hebrews":"Heb","James":"Jas","1 Peter":"1 Pet","2 Peter":"2 Pet","1 John":"1 John","2 John":"2 John","3 John":"3 John","Jude":"Jude","Revelation":"Rev"};
var WPM=200;
function journeyData(){
  var Sx=S(),p=Sx.progress||{idx:0,log:[]},log=p.log||[],today=A.laDate(),byDate={},byIdx={};
  log.forEach(function(l){if(!l||!l.date)return;(byDate[l.date]=byDate[l.date]||[]).push(l.idx);byIdx[l.idx]=l.date});
  var dates=Object.keys(byDate).sort(),best=0,run=0,prev=null;
  dates.forEach(function(d){run=prev&&dayDiff(prev,d)===1?run+1:1;if(run>best)best=run;prev=d});
  var cur=prev&&(prev===today||prev===addDays(today,-1))?run:0;
  if(!dates.length&&p.lastDate&&(p.lastDate===today||p.lastDate===addDays(today,-1)))cur=p.streak||0;
  best=Math.max(best,p.best||0,cur);
  var wk=addDays(today,-dow(today)),mo=today.slice(0,7),inWeek=0,inMonth=0,win=30,first=dates[0]||today;
  win=Math.max(1,Math.min(30,dayDiff(first,today)+1));
  var from=addDays(today,-(win-1)),inWin=0,wordsLogged=0;
  log.forEach(function(l){if(l.date>=wk)inWeek++;if(l.date&&l.date.slice(0,7)===mo)inMonth++;if(l.date>=from)inWin++;var s=P().sections[l.idx];if(s)wordsLogged+=s.w});
  var total=P().sections.length,left=Math.max(0,total-(p.idx||0)),readToday=!!byDate[today];
  var pace=dates.length>=3&&dayDiff(first,today)>=6?inWin/win:0;
  var st=A.derive(p.idx||0).stats;
  return {p:p,log:log,today:today,byDate:byDate,byIdx:byIdx,dates:dates,cur:cur,best:best,days:dates.length,inWeek:inWeek,inMonth:inMonth,win:win,inWin:inWin,pace:pace,
    left:left,total:total,readToday:readToday,st:st,wordsLogged:wordsLogged,
    finishPace:pace>0&&left?addDays(today,Math.max(0,Math.ceil(left/pace)-(readToday?0:1))):null,
    finishOne:left?addDays(today,left-(readToday?0:1)):null}}

function statTile(big,label,sub){return h("div",{class:"xj-stat"},h("div",{class:"v num",text:big}),h("div",{class:"k",text:label}),sub?h("div",{class:"s",text:sub}):null)}

// Calendar heatmap: 26 weeks, Sunday to Saturday columns. One element, tap position picks the day.
function heatmap(J){
  var weeks=26,end=addDays(J.today,6-dow(J.today)),start=addDays(end,-(weeks*7-1));
  var grid=h("div",{class:"xj-heat","aria-hidden":"true"}),months=h("div",{class:"xj-months","aria-hidden":"true"}),cells={};
  for(var w=0;w<weeks;w++){var wkStart=addDays(start,w*7),label="";
    for(var dd=0;dd<7;dd++){var day=addDays(wkStart,dd);if(day.slice(8)==="01"&&dd<7)label=monthName(day);}
    if(w===0&&!label)label=monthName(addDays(wkStart,6));
    months.appendChild(h("span",{text:label}));
    for(dd=0;dd<7;dd++){day=addDays(wkStart,dd);var n=(J.byDate[day]||[]).length,fut=day>J.today;
      var c=h("i",{class:(fut?"f":n>=3?"l3":n===2?"l2":n===1?"l1":"")+(day===J.today?" t":"")});c.dataset.d=day;cells[day]=c;
      c.style.gridColumn=String(w+1);c.style.gridRow=String(dd+1);grid.appendChild(c)}}
  var det=h("div",{class:"xj-day",role:"status","aria-live":"polite"});
  var sel=J.byDate[J.today]?J.today:(J.dates[J.dates.length-1]||J.today);
  if(sel<start)sel=J.today;
  var prevB=h("button",{class:"xs-step","aria-label":"Previous day",text:"\u2039"}),nextB=h("button",{class:"xs-step","aria-label":"Next day",text:"\u203a"});
  function pick(day){if(!day||day<start||day>J.today)return;if(cells[sel])cells[sel].classList.remove("sel");sel=day;cells[sel].classList.add("sel");
    var ids=J.byDate[day]||[];det.textContent="";
    add(det,h("div",{class:"xj-dayhd"},prevB,h("div",{class:"d"},h("b",{text:day===J.today?"Today":longDate(day).replace(/, \d{4}$/,"")}),h("span",{class:"note",text:ids.length?plural(ids.length,"reading"):"No reading this day"})),nextB));
    if(ids.length)add(det,h("div",{class:"list"},ids.map(function(i){var r=A.reading(i);return h("a",{href:"#/c/"+i},h("span",{},r.ref,h("div",{class:"m",text:r.title})),h("span",{class:"r",text:"#"+(i+1)}))})));
    prevB.disabled=day<=start;nextB.disabled=day>=J.today}
  prevB.onclick=function(){pick(addDays(sel,-1))};nextB.onclick=function(){pick(addDays(sel,1))};
  grid.addEventListener("click",function(e){var r=grid.getBoundingClientRect(),col=Math.floor((e.clientX-r.left)/(r.width/weeks)),row=Math.floor((e.clientY-r.top)/(r.height/7));
    col=Math.max(0,Math.min(weeks-1,col));row=Math.max(0,Math.min(6,row));pick(addDays(start,col*7+row))});
  var legend=h("div",{class:"xj-legend","aria-hidden":"true"},h("span",{text:"Less"}),h("i",{}),h("i",{class:"l1"}),h("i",{class:"l2"}),h("i",{class:"l3"}),h("span",{text:"More"}));
  var box=h("div",{class:"xj-cal"},months,grid,legend,det);
  box.setAttribute("aria-label","Reading calendar for the last six months: "+plural(J.dates.filter(function(d){return d>=start}).length,"reading day"));
  pick(sel);return box}

// Book progress: readings completed in each plan book
function bookState(J){var cur=J.p.idx||0;return P().books.map(function(b,bi){var done=Math.max(0,Math.min(b.n,cur-b.first));
  return {b:b,bi:bi,done:done,pct:done/b.n,finished:done>=b.n,current:cur>=b.first&&cur<b.first+b.n}})}
function bibleMap(J){
  var bs=bookState(J),wrap=h("div",{class:"xj-mapwrap"});
  [["NT","New Testament"],["OT","Old Testament"]].forEach(function(t){
    var list=bs.filter(function(x){return x.b.tst===t[0]}),fin=list.filter(function(x){return x.finished}).length;
    var grid=h("div",{class:"xj-map"});
    list.forEach(function(x){var nm=x.b.name;
      grid.appendChild(h("button",{class:"xj-tile"+(x.finished?" done":"")+(x.current?" cur":""),style:"--p:"+(x.pct*100).toFixed(1)+"%",
        "aria-label":nm+": "+(x.finished?"finished":x.done+" of "+x.b.n+" readings")+(x.current?", current book":""),onclick:function(){bookSheet(x,J)}},
        h("span",{class:"n",text:ABBR[nm]||nm}),h("span",{class:"c num",text:x.finished?"":x.done+"/"+x.b.n}),x.finished?h("span",{class:"ok",html:svgI(ICON.check)}):null))});
    add(wrap,h("div",{class:"xj-maphd"},h("span",{class:"lbl",text:t[1]}),h("span",{class:"note num",text:fin+" of "+list.length+" finished"})),grid)});
  return wrap}
function bookSheet(x,J){
  var b=x.b,rows=h("div",{class:"list xj-blist"}),cur=J.p.idx||0;
  for(var i=b.first;i<b.first+b.n;i++)(function(i){var s=P().sections[i],r=A.reading(i),stat,cls="";
    if(i<cur){stat=J.byIdx[i]?"Read "+A.short(J.byIdx[i]):"Read";cls="d"}else if(i===cur){stat="Current";cls="c"}else stat="Upcoming";
    var comm=h("span",{class:"xj-cl"});
    rows.appendChild(h("div",{class:"it xj-brow "+cls},
      h("div",{class:"xj-bmain"},h("span",{class:"xj-dot","aria-hidden":"true"}),h("span",{},h("span",{text:r.ref}),h("div",{class:"m",text:s.t+" \u00b7 "+hm(Math.max(2,s.w/WPM))}))),
      h("div",{class:"xj-bside"},h("span",{class:"r",text:stat}),h("span",{class:"xj-links"},h("a",{href:"#/read/"+i,class:"btn small plain",text:"Text"}),comm))));
    commIndex().then(function(ix){if(ix[i])comm.appendChild(h("a",{href:"#/c/"+i,class:"btn small plain",text:"Commentary"}))})})(i);
  A.openSheet(h("div",{class:"xj-bhead"},h("h3",{text:b.name}),h("div",{class:"note",text:b.tag||""})),
    h("div",{class:"bar"},h("i",{style:"width:"+(x.pct*100).toFixed(1)+"%"})),
    h("div",{class:"note num",text:(x.finished?"Finished":x.done+" of "+b.n+" readings")+" \u00b7 "+b.ch+" chapter"+(b.ch>1?"s":"")+" \u00b7 "+A.fmt(b.w)+" words \u00b7 about "+hm(b.w/WPM)}),rows);
  var c=rows.querySelector(".xj-brow.c");if(c)setTimeout(function(){c.scrollIntoView({block:"center"})},30)}

function finishedBooks(J){var bs=bookState(J).filter(function(x){return x.finished});
  if(!bs.length)return h("p",{class:"note",style:"margin:0",text:"Books you finish will be listed here with the day you finished them."});
  return h("div",{class:"list"},bs.slice().reverse().map(function(x){var b=x.b,s=J.byIdx[b.first],e=J.byIdx[b.first+b.n-1],span=s&&e?dayDiff(s,e)+1:0;
    return h("button",{class:"it xj-fin",onclick:function(){bookSheet(x,J)}},h("span",{},h("span",{class:"xj-chk",html:svgI(ICON.check)}),b.name,
      h("div",{class:"m",text:plural(b.n,"reading")+(span?" over "+plural(span,"day"):"")})),h("span",{class:"r",text:e?niceDate(e):"Before tracking"}))}))}

// Milestones: dates come from the log; ones not reached yet show how far along you are.
function milestones(J){var log=J.log.slice().sort(function(a,b){return (a.at||a.date)<(b.at||b.date)?-1:1}),out=[];
  [1,10,50,100,250,516].forEach(function(n){out.push({t:n===1?"First reading":n===516?"The whole Bible":plural(n,"reading"),date:log.length>=n?log[n-1].date:null,got:(J.p.idx||0)>=n,pr:Math.min(1,(J.p.idx||0)/n),sub:n===516?"All 516 readings":null})});
  var run=0,prev=null,hit={};J.dates.forEach(function(d){run=prev&&dayDiff(prev,d)===1?run+1:1;prev=d;[7,30,100].forEach(function(n){if(run>=n&&!hit[n])hit[n]=d})});
  [7,30,100].forEach(function(n){out.splice(out.length-1,0,{t:n+"-day streak",date:hit[n]||null,got:!!hit[n]||J.best>=n,pr:Math.min(1,J.best/n)})});
  var nt=P().books.filter(function(b){return b.tst==="NT"}),ntEnd=nt[nt.length-1].first+nt[nt.length-1].n;
  out.splice(out.length-1,0,{t:"New Testament",sub:"All 27 books",date:J.byIdx[ntEnd-1]||null,got:(J.p.idx||0)>=ntEnd,pr:Math.min(1,(J.p.idx||0)/ntEnd)});
  var half=null,w=0;log.forEach(function(l){var s=P().sections[l.idx];if(s)w+=s.w;if(!half&&w>=P().totalWords/2)half=l.date});
  out.splice(out.length-1,0,{t:"Halfway",sub:"Half of the Bible\u2019s words",date:half,got:J.st.pctWords>=50,pr:Math.min(1,J.st.pctWords/50)});
  out.sort(function(a,b){return (b.got?1:0)-(a.got?1:0)||(a.got?((a.date||"9")<(b.date||"9")?-1:(a.date||"9")>(b.date||"9")?1:0):b.pr-a.pr)});
  var got=out.filter(function(m){return m.got}).length,next=out.filter(function(m){return !m.got}).slice(0,2),shown=out.filter(function(m){return m.got}).concat(next);
  return h("div",{class:"xj-ms"},shown.map(function(m){return h("div",{class:"xj-m"+(m.got?" got":"")},
    h("span",{class:"xj-medal","aria-hidden":"true",style:m.got?null:"--p:"+(m.pr*360).toFixed(0)+"deg",html:m.got?svgI(ICON.check):""}),
    h("span",{class:"xj-mt"},h("b",{text:m.t}),h("span",{class:"note",text:m.got?(m.date?niceDate(m.date):m.sub||"Reached"):(m.pr>=.01?"Next \u00b7 "+Math.floor(m.pr*100)+"% there":"Up next")})))}),
    got===out.length?null:h("p",{class:"note xj-mnote",text:plural(got,"milestone")+" of "+out.length+" reached"}))}

function renderJourney(parts,q,app){setTab("more");
  if(!S().progress){add(app,h("h2",{class:"xj-h",style:"margin-top:16px",text:"Your journey"}),h("div",{class:"card"},h("p",{class:"note",style:"margin:0",text:"Choose your starting point on Today and your reading days will appear here."}),h("a",{class:"btn gold",style:"align-self:flex-start",href:"#/today",text:"Go to Today"})));return}
  var J=journeyData(),st=J.st;
  add(app,h("div",{class:"xj-top"},h("h2",{class:"xj-h",text:"Your journey"}),h("a",{class:"btn small plain",href:"#/highlights",html:svgI(ICON.hl,"xs-ic sm")+" Highlights"})));
  if(!J.log.length)add(app,h("div",{class:"card xj-empty"},h("div",{class:"xj-emptyart","aria-hidden":"true"},h("i"),h("i"),h("i"),h("i",{class:"l1"}),h("i",{class:"l2"}),h("i",{class:"l3"}),h("i",{class:"t"})),
    h("p",{style:"margin:0",text:"Your journey starts with one reading. Each day you mark a reading complete fills in a square on the calendar below, and the map of the Bible fills with gold as you go."})));
  // Streaks and counts
  add(app,h("section",{class:"xj-stats","aria-label":"Streaks and totals"},
    statTile(String(J.cur),"Current streak",J.cur?(J.readToday?"Including today":"Read today to keep it"):"Start one today"),
    statTile(String(J.best),"Best streak","days in a row"),
    statTile(A.fmt(J.days),"Reading days",J.dates.length?"since "+niceDate(J.dates[0]):"none yet"),
    statTile(String(J.inWeek),"This week",plural(J.inWeek,"reading").replace(/^[\d,]+ /,"")),
    statTile(String(J.inMonth),"This month",plural(J.inMonth,"reading").replace(/^[\d,]+ /,"")),
    statTile(A.fmt(st.sectionsDone),"Readings done","of "+st.totalSections)));
  // Calendar
  add(app,h("section",{class:"card"},h("h3",{text:"Reading days"}),heatmap(J)));
  add(app,h("section",{class:"card"},h("h3",{text:"Milestones"}),milestones(J)));
  // Pace
  var pace=h("section",{class:"card"},h("h3",{text:"Pace"}));
  if(!J.left)add(pace,h("p",{style:"margin:0",text:"Every reading is complete. Well done, good and faithful reader."}));
  else if(!J.pace)add(pace,h("p",{class:"note",style:"margin:0",text:(J.dates.length?"Keep reading for a few more days to see your pace. ":"Read for a few days to see your pace. ")+"At one reading a day you would finish on "+niceDate(J.finishOne)+"."}));
  else{var maxP=Math.max(J.pace,1),ahead=J.finishPace<J.finishOne;
    add(pace,h("div",{class:"xj-pace"},h("div",{class:"v num",text:J.pace.toFixed(J.pace<10?1:0)}),h("div",{class:"k",text:"readings a day, on average over the last "+plural(J.win,"day")+" ("+J.inWin+" read)"})),
      h("div",{class:"xj-cmp"},
        h("div",{class:"xj-crow"},h("span",{class:"lab",text:"At your pace"}),h("span",{class:"bar"},h("i",{style:"width:"+(J.pace/maxP*100).toFixed(0)+"%"})),h("b",{class:"num",text:niceDate(J.finishPace)})),
        h("div",{class:"xj-crow"},h("span",{class:"lab",text:"One a day"}),h("span",{class:"bar"},h("i",{class:"alt",style:"width:"+(1/maxP*100).toFixed(0)+"%"})),h("b",{class:"num",text:niceDate(J.finishOne)}))),
      h("p",{class:"note",style:"margin:0",text:plural(J.left,"reading")+" to go. "+(J.finishPace===J.finishOne?"Your pace matches one a day.":ahead?"Your pace finishes "+plural(dayDiff(J.finishPace,J.finishOne),"day")+" sooner than one a day.":"One a day would finish "+plural(dayDiff(J.finishOne,J.finishPace),"day")+" sooner.")}))}
  add(app,pace);
  // Words and time
  add(app,h("section",{class:"card"},h("h3",{text:"Words and time"}),
    h("div",{class:"xj-two"},h("div",{},h("div",{class:"v num",text:A.fmt(st.wordsRead)}),h("div",{class:"k",text:"words read · "+st.pctWords.toFixed(1)+"% of the Bible"})),
      h("div",{},h("div",{class:"v num",text:hm(st.wordsRead/WPM)}),h("div",{class:"k",text:"of reading, at about "+WPM+" words a minute"}))),
    h("div",{class:"bar"},h("i",{style:"width:"+Math.max(st.wordsRead?1:0,st.pctWords)+"%"})),
    h("p",{class:"note",style:"margin:0",text:"About "+hm((st.totalWords-st.wordsRead)/WPM)+" of reading left in the whole Bible."+(J.wordsLogged&&J.wordsLogged!==st.wordsRead?" Since you started tracking: "+A.fmt(J.wordsLogged)+" words.":"")})));
  // Bible map
  add(app,h("section",{class:"card"},h("h3",{text:"The whole Bible"}),h("p",{class:"note",style:"margin:0",text:"In your reading order, New Testament first. Gold fills each book as you read it; tap a book to see its readings."}),bibleMap(J)));
  // Books finished
  add(app,h("section",{class:"card"},h("h3",{text:"Books finished"}),finishedBooks(J)))}
A.hooks.routes.journey=renderJourney;

// Today: a small card linking to the Journey and Highlights pages
A.hooks.today.push(function(p){if(!p)return null;var J=journeyData(),strip=h("span",{class:"xj-strip","aria-hidden":"true"});
  for(var i=13;i>=0;i--){var d=addDays(J.today,-i),n=(J.byDate[d]||[]).length;strip.appendChild(h("i",{class:(n>=3?"l3":n===2?"l2":n===1?"l1":"")+(i===0?" t":"")}))}
  var nh=Object.keys(S().hl).length;
  return h("section",{class:"card xj-todaycard","aria-label":"Your journey"},
    h("a",{class:"xj-jlink",href:"#/journey"},h("span",{class:"xj-jic",html:svgI(ICON.path)}),
      h("span",{class:"xj-jtx"},h("b",{text:"Your journey"}),h("span",{class:"note",text:J.days?plural(J.days,"reading day")+" \u00b7 "+J.st.booksDone+" of 66 books":"Calendar, pace and a map of the Bible"})),strip),
    nh?h("a",{class:"xj-hlink",href:"#/highlights"},h("span",{html:svgI(ICON.hl,"xs-ic sm")}),h("span",{text:plural(nh,"highlighted verse")}),h("span",{class:"chev",text:"\u203a"})):null)});

// More: links
A.hooks.more.push(function(){var nh=Object.keys(S().hl).length;
  return h("section",{class:"card"},h("h3",{text:"Your journey"}),h("div",{class:"list"},
    h("a",{href:"#/journey"},h("span",{},"Journey",h("div",{class:"m",text:"Reading calendar, streaks, pace and the whole-Bible map"})),h("span",{class:"r",text:"\u203a"})),
    h("a",{href:"#/highlights"},h("span",{},"Highlights",h("div",{class:"m",text:nh?plural(nh,"highlighted verse")+", by book":"Verses you highlight, collected by book"})),h("span",{class:"r",text:"\u203a"}))))});

// ---------- Highlights collection ----------
var HLN={gold:"Gold",blue:"Blue",green:"Green",rose:"Rose",violet:"Violet"},hlFilter="";
function renderHighlights(parts,q,app){setTab("notes");
  var Sx=S(),HLC=A.HLC,keys=Object.keys(Sx.hl).filter(function(k){return /^\d+\.\d+\.\d+$/.test(k)}).map(function(k){var p=k.split(".").map(Number);return {k:k,c:p[0],ch:p[1],v:p[2],col:Sx.hl[k]}})
    .sort(function(a,b){return a.c-b.c||a.ch-b.ch||a.v-b.v});
  add(app,h("div",{class:"xj-top"},h("div",{},h("a",{href:"#/notes",class:"note",text:"\u2039 Notes"}),h("h2",{class:"xj-h",text:"Highlights"})),
    keys.length?h("span",{class:"pill gold num",text:plural(keys.length,"verse")}):null));
  if(!keys.length){add(app,h("div",{class:"card xh-empty"},h("div",{class:"xh-sw","aria-hidden":"true"},Object.keys(HLN).map(function(c){return h("i",{style:"background:"+HLC[c]})})),
    h("p",{style:"margin:0",text:"No highlights yet. Tap any verse while reading to highlight it in one of five colors; every highlighted verse is gathered here by book."}),
    h("div",{class:"row"},h("a",{class:"btn gold",href:S().progress?"#/read/"+Math.min(S().progress.idx,515):"#/bible",text:"Open today's reading"}),h("a",{class:"btn plain",href:"#/bible",text:"Bible"}))));return}
  var counts={};keys.forEach(function(x){counts[x.col]=(counts[x.col]||0)+1});
  if(hlFilter&&!counts[hlFilter])hlFilter="";
  var bar=h("div",{class:"xh-filter",role:"group","aria-label":"Filter by color"}),list=h("div",{class:"xh-books"});
  function chip(c,label,n){return h("button",{class:hlFilter===c?"on":"","data-c":c||"all","aria-pressed":String(hlFilter===c),onclick:function(){hlFilter=c;
    bar.querySelectorAll("button").forEach(function(b){var on=b.dataset.c===(c||"all");b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on))});draw()}},
    c?h("i",{style:"background:"+HLC[c]}):null,h("span",{text:label}),h("span",{class:"num n",text:String(n)}))}
  bar.appendChild(chip("","All",keys.length));
  Object.keys(HLN).forEach(function(c){if(counts[c])bar.appendChild(chip(c,HLN[c],counts[c]))});
  add(app,bar,list);
  var pref=Sx.settings.tr||"BSB",texts={};
  function codeFor(c){return A.trAvail(pref,c)?pref:"BSB"}
  function draw(){list.textContent="";var shown=keys.filter(function(x){return !hlFilter||x.col===hlFilter}),groups=[],g=null;
    shown.forEach(function(x){if(!g||g.c!==x.c){g={c:x.c,items:[]};groups.push(g)}g.items.push(x)});
    groups.forEach(function(g){var sec=h("section",{class:"xh-book"},h("div",{class:"xh-bh"},h("h3",{text:CANON[g.c-1]}),h("span",{class:"note num",text:String(g.items.length)})));
      g.items.forEach(function(x){var code=codeFor(x.c),tEl=h("div",{class:"xh-t"});
        var t=texts[code+"/"+x.k];if(t!=null)tEl.textContent=t||"Not saved on this phone yet.";else{tEl.textContent="\u2026";tEl.classList.add("ld")}
        tEl.dataset.k=code+"/"+x.k;
        sec.appendChild(h("div",{class:"xh-row",style:"--hc:"+(HLC[x.col]||"#c9a24a")},
          h("a",{class:"xh-main",href:"#/bible/"+x.c+"/"+x.ch+"/"+x.v},h("div",{class:"xh-ref"},h("b",{text:bookTitle(x.c)+" "+x.ch+":"+x.v}),h("span",{class:"note",text:A.TRMAP()[code]?A.TRMAP()[code].short:code}),
            Sx.notes[x.k]?h("span",{class:"pill",text:"Note"}):null),tEl),
          h("button",{class:"xh-share","aria-label":"Share "+bookTitle(x.c)+" "+x.ch+":"+x.v+" as an image",html:svgI(ICON.image),onclick:function(){shareVerse(x.c,x.ch,x.v,code)}})))});
      list.appendChild(sec)});
    loadTexts(shown)}
  // Loads each needed chapter once (books are cached by the app) and fills the rows in place.
  function loadTexts(shown){var need={};shown.forEach(function(x){var code=codeFor(x.c);if(texts[code+"/"+x.k]==null)need[code+"/"+x.c+"/"+x.ch]=[code,x.c,x.ch]});
    Object.keys(need).reduce(function(pr,id){var n=need[id];return pr.then(function(){return A.chapterVerses(n[0],n[1],n[2]).then(function(vs){
      keys.forEach(function(x){if(x.c===n[1]&&x.ch===n[2]){var v=(vs||[]).find(function(q){return q.n===x.v});texts[n[0]+"/"+x.k]=v?cleanText(v.t).replace(/\u00a0/g," "):""}})}).catch(function(){
      keys.forEach(function(x){if(x.c===n[1]&&x.ch===n[2])texts[n[0]+"/"+x.k]=""})}).then(function(){
      list.querySelectorAll(".xh-t.ld").forEach(function(el){var t=texts[el.dataset.k];if(t!=null){el.textContent=t||"Not saved on this phone yet. Open it once while online.";el.classList.remove("ld")}})})})},Promise.resolve())}
  draw()}
A.hooks.routes.highlights=renderHighlights;

window.Extras={shareVerse:shareVerse,drawCard:drawCard,cleanText:cleanText,DESIGNS:DESIGNS};
})();
