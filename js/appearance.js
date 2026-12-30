/* Reading appearance: page colours (themes), font, size, spacing, width, margins,
   alignment, verse numbers. Implements the shared appearance contract:
   CSS variables --r-* on :root, a theme-<name> class on <html>, and
   window.Appearance = {apply(), openPanel(onChange), get()}.
   Settings live in S.settings.look. This file is loaded in <head> so the saved theme
   is applied before the first paint; it joins the app (BibleApp) once that has loaded. */
(function(){
"use strict";
var KEY="bibleapp.v1";
var root=document.documentElement;

// ---------- Themes ----------
// r: reading surface (--r-*), p: commentary page (--p-*), a: whole-app palette,
// bar: the strip behind the iPhone status bar in light themes (its text is always white).
var THEMES={
  night:{name:"Night",light:false,
    r:{bg:"#070f21",fg:"#f6f1e4",muted:"#a9b4cc",accent:"#c9a24a",head:"#f0d996",card:"#15294d",line:"#2a406c"},
    p:{bg:"#f6f1e4",fg:"#1d2433",head:"#0f1f3d",link:"#5a4a1c",muted:"#5b6478",rule:"#c9b88a",pullbg:"#0f1f3d",pullfg:"#f0d996",pullsm:"#a9b4cc",btn:"#0f1f3d",btnfg:"#f6f1e4",icon:"#f0d996",field:"#fffdf6",fieldfg:"#1d2433",fieldline:"#d8cba6"},
    a:{deep:"#070f21",navy:"#0f1f3d",panel:"#15294d",line:"#2a406c",gold:"#c9a24a",pale:"#f0d996",ivory:"#f6f1e4",mute:"#a9b4cc",ink:"#1d2433",ok:"#7fc8a0"}},
  sepia:{name:"Sepia",light:true,bar:"#5b4630",
    r:{bg:"#f6eedb",fg:"#45341f",muted:"#6e5a43",accent:"#8b5a17",head:"#7a4f12",card:"#ede1c4",line:"#d9c7a0"},
    p:{bg:"#fbf6e9",fg:"#3f301d",head:"#6b4512",link:"#7a4a10",muted:"#6e5a43",rule:"#d6c193",pullbg:"#efe2c2",pullfg:"#5a3c10",pullsm:"#6e5a43",btn:"#ede1c4",btnfg:"#45341f",icon:"#8b5a17",field:"#fffdf6",fieldfg:"#3f301d",fieldline:"#d6c193"},
    a:{deep:"#f6eedb",navy:"#efe4c9",panel:"#fcf7ea",line:"#dccaa4",gold:"#8f6420",goldfg:"#ffffff",pale:"#7f5214",ivory:"#3f2f1c",mute:"#6b5841",ink:"#fbf6e9",ok:"#2f6e45"}},
  paper:{name:"Paper",light:true,bar:"#2c2c2e",
    r:{bg:"#fdfdfb",fg:"#1c1c1e",muted:"#5c5f66",accent:"#8a6416",head:"#7a5810",card:"#f2f2ef",line:"#dcdcd6"},
    p:{bg:"#ffffff",fg:"#1c1c1e",head:"#1f2d4d",link:"#6e5012",muted:"#5c5f66",rule:"#d8ccaa",pullbg:"#f3f0e6",pullfg:"#5c4510",pullsm:"#5c5f66",btn:"#f2f2ef",btnfg:"#1c1c1e",icon:"#8a6416",field:"#fbfbf8",fieldfg:"#1c1c1e",fieldline:"#d4d4ce"},
    a:{deep:"#fdfdfb",navy:"#f4f4f1",panel:"#ffffff",line:"#dcdcd6",gold:"#8a6416",goldfg:"#ffffff",pale:"#7a5810",ivory:"#1c1c1e",mute:"#5c5f66",ink:"#fdfdfb",ok:"#2a6e44"}},
  black:{name:"Black",light:false,
    r:{bg:"#000000",fg:"#d8d3c6",muted:"#8f8a80",accent:"#b3914a",head:"#c8ac6c",card:"#121212",line:"#2a2a2a"},
    p:{bg:"#101010",fg:"#d8d3c6",head:"#c8ac6c",link:"#d1b878",muted:"#8f8a80",rule:"#3a3428",pullbg:"#1b1a17",pullfg:"#d6bd80",pullsm:"#8f8a80",btn:"#1e1e1e",btnfg:"#d8d3c6",icon:"#c8ac6c",field:"#0a0a0a",fieldfg:"#d8d3c6",fieldline:"#333"},
    a:{deep:"#000000",navy:"#0e0e0e",panel:"#141414",line:"#2b2b2b",gold:"#a8873e",pale:"#cdb173",ivory:"#d8d3c6",mute:"#8f8a80",ink:"#121212",ok:"#6fae8a"}},
  slate:{name:"Slate",light:false,
    r:{bg:"#1e2630",fg:"#e4e8ee",muted:"#a4afbd",accent:"#d2ad5e",head:"#e2c57e",card:"#29333f",line:"#3a4655"},
    p:{bg:"#26303b",fg:"#e4e8ee",head:"#e2c57e",link:"#e6cd8e",muted:"#a4afbd",rule:"#46505e",pullbg:"#1e2630",pullfg:"#e8cc84",pullsm:"#a4afbd",btn:"#1e2630",btnfg:"#e4e8ee",icon:"#e2c57e",field:"#1e2630",fieldfg:"#e4e8ee",fieldline:"#46505e"},
    a:{deep:"#1e2630",navy:"#242d38",panel:"#29333f",line:"#3a4655",gold:"#c9a24a",pale:"#e2c57e",ivory:"#e4e8ee",mute:"#a4afbd",ink:"#1e2630",ok:"#86c9a5"}},
  dusk:{name:"Dusk",light:false,
    r:{bg:"#221d18",fg:"#ebdfc9",muted:"#ab9d87",accent:"#d0a254",head:"#ddb872",card:"#2e2720",line:"#463b2f"},
    p:{bg:"#2b241d",fg:"#ebdfc9",head:"#ddb872",link:"#e4c486",muted:"#ab9d87",rule:"#51442f",pullbg:"#1d1914",pullfg:"#e2c07c",pullsm:"#ab9d87",btn:"#1d1914",btnfg:"#ebdfc9",icon:"#ddb872",field:"#1d1914",fieldfg:"#ebdfc9",fieldline:"#51442f"},
    a:{deep:"#221d18",navy:"#29231d",panel:"#2e2720",line:"#463b2f",gold:"#c9a24a",pale:"#e2bf7a",ivory:"#ebdfc9",mute:"#ab9d87",ink:"#221d18",ok:"#8fc49c"}},
  sage:{name:"Sage",light:true,bar:"#33402c",
    r:{bg:"#eaefe3",fg:"#233020",muted:"#56634f",accent:"#5c6b1f",head:"#4d5c17",card:"#dfe6d5",line:"#c6d1b8"},
    p:{bg:"#f4f7ef",fg:"#223020",head:"#34461f",link:"#4b5a14",muted:"#56634f",rule:"#c3cfae",pullbg:"#e1e9d4",pullfg:"#3e4f14",pullsm:"#56634f",btn:"#dfe6d5",btnfg:"#233020",icon:"#5c6b1f",field:"#fbfcf8",fieldfg:"#223020",fieldline:"#c3cfae"},
    a:{deep:"#eaefe3",navy:"#e2e8d9",panel:"#f6f8f1",line:"#c9d3bb",gold:"#5f6e1c",goldfg:"#ffffff",pale:"#4f5e16",ivory:"#223020",mute:"#55624e",ink:"#f4f7ef",ok:"#2d6a3e"}}
};
var ORDER=["night","sepia","paper","black","slate","dusk","sage","auto"];
var FONTS=[
  {id:"arial",name:"Arial",stack:"Arial,Helvetica,\"Liberation Sans\",sans-serif"},
  {id:"georgia",name:"Georgia",stack:"Georgia,\"DejaVu Serif\",\"Times New Roman\",serif"},
  {id:"iowan",name:"Iowan Old Style",stack:"\"Iowan Old Style\",\"Palatino Linotype\",FreeSerif,Georgia,serif"},
  {id:"palatino",name:"Palatino",stack:"Palatino,\"Palatino Linotype\",\"Book Antiqua\",\"URW Palladio L\",P052,\"Liberation Serif\",serif"},
  {id:"newyork",name:"New York",stack:"ui-serif,\"New York\",Caladea,Georgia,serif"},
  {id:"charter",name:"Charter",stack:"Charter,\"Bitstream Charter\",\"Charis SIL\",Georgia,serif"},
  {id:"avenir",name:"Avenir Next",stack:"\"Avenir Next\",Avenir,Inter,\"Segoe UI\",Helvetica,Arial,sans-serif"},
  {id:"system",name:"System",stack:"-apple-system,system-ui,ui-sans-serif,\"DejaVu Sans\",\"Segoe UI\",Roboto,sans-serif"}];
var LH={compact:1.5,normal:1.7,relaxed:1.9,loose:2.15};
var MEASURE={narrow:"30em",medium:"38em",wide:"48em"};
var PAD={narrow:14,normal:20,wide:32};
var DEF={theme:"night",font:"arial",size:18,lh:"normal",measure:"medium",pad:"normal",align:"left",vnums:true,lines:false,app:false};
// Routes that are reading surfaces: the whole screen takes the reading theme there.
var READING_ROUTES=["read","bible","pages"];

var S=null;            // the app's state once BibleApp is ready
var look=null;         // current settings object (S.settings.look once joined)
var dark=window.matchMedia?matchMedia("(prefers-color-scheme: dark)"):null;

function fromSettings(st){st=st||{};var L=st.look&&typeof st.look==="object"?st.look:null,fresh=!L,k;
  if(fresh){L={};L.size=Number(st.fs)||DEF.size;L.lines=!!st.lines}
  for(k in DEF)if(L[k]==null)L[k]=DEF[k];
  if(!THEMES[L.theme]&&L.theme!=="auto")L.theme=DEF.theme;
  if(!fontOf(L.font))L.font=DEF.font;
  L.size=Math.max(14,Math.min(32,Math.round(Number(L.size)||18)));
  if(!LH[L.lh])L.lh=DEF.lh;if(!MEASURE[L.measure])L.measure=DEF.measure;if(!PAD[L.pad])L.pad=DEF.pad;
  if(L.align!=="justify")L.align="left";
  return {look:L,fresh:fresh}}
function fontOf(id){for(var i=0;i<FONTS.length;i++)if(FONTS[i].id===id)return FONTS[i];return null}
function resolved(name){if(name==="auto")return dark&&dark.matches?"night":"paper";return THEMES[name]?name:"night"}
function curRoute(){return (location.hash||"#/today").replace(/^#\/?/,"").split(/[/?]/)[0]||"today"}
function isReadingRoute(){return READING_ROUTES.indexOf(curRoute())>=0}

// Early start: read the saved settings straight from storage, before the app loads.
try{var raw=JSON.parse(localStorage.getItem(KEY));look=fromSettings(raw&&raw.settings).look}catch(e){look=fromSettings({}).look}

var PAL=["deep","navy","panel","line","gold","pale","ivory","mute","ink","ok","goldfg"];
function setVar(n,v){if(v==null)root.style.removeProperty(n);else root.style.setProperty(n,v)}
function apply(){
  // A restored backup replaces S.settings.look: pick the new object up.
  if(S&&S.settings.look!==look){S.settings.look=look=fromSettings(S.settings).look}
  var L=look,name=resolved(L.theme),T=THEMES[name],k;
  var themed=!!(L.app||isReadingRoute()),pal=themed&&name!=="night";
  ORDER.forEach(function(n){root.classList.remove("theme-"+n)});
  root.classList.add("theme-"+name);
  root.classList.toggle("look-light",!!T.light);
  root.classList.toggle("app-themed",themed);
  root.classList.toggle("pal",pal);
  root.classList.toggle("vn-hide",!L.vnums);
  root.classList.toggle("look-lines",!!L.lines);
  root.classList.toggle("look-justify",L.align==="justify");
  root.setAttribute("data-route",curRoute());
  for(k in T.r)setVar("--r-"+k,T.r[k]);
  for(k in T.p)setVar("--p-"+k,T.p[k]);
  setVar("--r-bar",T.bar||"transparent");
  setVar("--r-font",fontOf(L.font).stack);
  setVar("--r-size",L.size+"px");setVar("--fs",L.size+"px");
  setVar("--r-lh",String(LH[L.lh]));
  setVar("--r-measure",MEASURE[L.measure]);
  setVar("--r-pad",PAD[L.pad]+"px");
  setVar("--r-align",L.align==="justify"?"justify":"left");
  // Whole-app palette (Night is the stylesheet's own palette, so it needs nothing).
  PAL.forEach(function(p){if(pal)setVar("--"+p,T.a[p]);else root.style.removeProperty("--"+p)});
  root.style.colorScheme=themed?(T.light?"light":"dark"):"";
  var meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute("content",pal?T.a.deep:"#070f21");
  // The reader marks its text "lines" when it renders; keep open pages in step.
  if(document.querySelectorAll)Array.prototype.forEach.call(document.querySelectorAll(".text"),function(t){t.classList.toggle("lines",!!L.lines)});
  if(S){S.settings.fs=L.size;S.settings.lines=!!L.lines}}
apply();
window.addEventListener("hashchange",apply);
if(dark){var onDark=function(){if(look.theme==="auto")apply()};if(dark.addEventListener)dark.addEventListener("change",onDark);else if(dark.addListener)dark.addListener(onDark)}

function get(){var o={},k;for(k in look)o[k]=look[k];var name=resolved(look.theme),T=THEMES[name];
  o.resolved=name;o.light=!!T.light;o.colors=T.r;o.fontStack=fontOf(look.font).stack;o.lineHeight=LH[look.lh];o.padPx=PAD[look.pad];o.measureCss=MEASURE[look.measure];return o}

// ---------- Joining the app ----------
function join(){
  if(S||!window.BibleApp)return;
  S=BibleApp.state();
  var st=S.settings,r=fromSettings(st);
  // A restored backup may bring its own look; otherwise keep what this phone uses.
  st.look=r.look;look=st.look;
  apply();if(r.fresh)BibleApp.save();
  if(BibleApp.applyFont)BibleApp.applyFont()}
document.addEventListener("DOMContentLoaded",join);
function commit(){if(!S)join();if(S){S.settings.look=look;apply();BibleApp.save()}else apply()}

// ---------- UI helpers ----------
function el(tag,attrs){var e=document.createElement(tag),k;attrs=attrs||{};
  for(k in attrs){var v=attrs[k];if(v==null||v===false)continue;
    if(k==="class")e.className=v;else if(k==="text")e.textContent=v;else if(k==="html")e.innerHTML=v;
    else if(k.slice(0,2)==="on")e.addEventListener(k.slice(2),v);else if(k==="style")e.setAttribute("style",v);else e.setAttribute(k,v===true?"":v)}
  for(var i=2;i<arguments.length;i++){var c=arguments[i];if(c==null||c===false)continue;(Array.isArray(c)?c:[c]).forEach(function(x){if(x!=null)e.appendChild(typeof x==="object"?x:document.createTextNode(String(x)))})}
  return e}
function chipStyle(name){if(name==="auto"){var P=THEMES.paper.r,N=THEMES.night.r;
    return "background:linear-gradient(135deg,"+P.bg+" 0 50%,"+N.bg+" 50% 100%);color:"+P.fg+";border-color:"+P.line}
  var r=THEMES[name].r;return "background:"+r.bg+";color:"+r.fg+";border-color:"+r.line}
function themeChips(refresh){
  var row=el("div",{class:"lk-themes",role:"radiogroup","aria-label":"Page colour"});
  ORDER.forEach(function(n){var on=look.theme===n,label=n==="auto"?"Auto":THEMES[n].name;
    var aa=n==="auto"?el("span",{class:"lk-aa lk-split"},el("i",{style:"color:"+THEMES.paper.r.fg,text:"A"}),el("i",{style:"color:"+THEMES.night.r.fg,text:"a"})):el("span",{class:"lk-aa",text:"Aa"});
    row.appendChild(el("button",{class:"lk-theme"+(on?" on":""),role:"radio","aria-checked":String(on),"aria-label":label+(n==="auto"?": Paper by day, Night in dark mode":" theme"),
      onclick:function(){look.theme=n;commit();refresh()}},el("span",{class:"lk-chip",style:chipStyle(n)},aa),el("span",{class:"lk-tn",text:label})))});
  return row}
function seg(label,opts,key,refresh){
  var box=el("div",{class:"lk-seg",role:"radiogroup","aria-label":label});
  opts.forEach(function(o){var on=look[key]===o[0];box.appendChild(el("button",{class:on?"on":"",role:"radio","aria-checked":String(on),"aria-label":o[2]||o[1],onclick:function(){look[key]=o[0];commit();refresh()},html:o[1]}))});
  return el("div",{class:"lk-row"},el("div",{class:"lk-lbl",text:label}),box)}
function sizeCtl(refresh){
  var val=el("span",{class:"lk-val num",text:look.size+" pt"});
  var rng=el("input",{type:"range",min:"14",max:"32",step:"1",value:String(look.size),"aria-label":"Text size",class:"lk-range"});
  function set(n){n=Math.max(14,Math.min(32,n));look.size=n;rng.value=String(n);val.textContent=n+" pt";commit();refresh(true)}
  rng.oninput=function(){set(Number(rng.value))};
  return el("div",{class:"lk-row"},el("div",{class:"lk-lbl"},"Text size",val),
    el("div",{class:"lk-size"},el("button",{class:"lk-step","aria-label":"Smaller text",onclick:function(){set(look.size-1)},html:'<span style="font-size:14px">A</span>'}),rng,
      el("button",{class:"lk-step","aria-label":"Larger text",onclick:function(){set(look.size+1)},html:'<span style="font-size:22px">A</span>'})))}
function toggle(label,key,hint,refresh){
  var cb=el("input",{type:"checkbox",role:"switch",class:"lk-switch"});cb.checked=!!look[key];
  cb.onchange=function(){look[key]=cb.checked;commit();refresh()};
  return el("label",{class:"lk-tog"},el("span",{},label,hint?el("small",{text:hint}):null),cb)}
function fontGrid(refresh){
  var g=el("div",{class:"lk-fonts",role:"radiogroup","aria-label":"Font"});
  FONTS.forEach(function(f){var on=look.font===f.id;g.appendChild(el("button",{class:on?"on":"",role:"radio","aria-checked":String(on),style:"font-family:"+f.stack,onclick:function(){look.font=f.id;commit();refresh()},text:f.name}))});
  return g}
function preview(){
  var vs=[[1,"In the beginning was the Word, and the Word was with God, and the Word was God."],[2,"He was with God in the beginning."],[3,"Through Him all things were made, and without Him nothing was made that has been made."]];
  var t=el("div",{class:"text lk-ptext"+(look.lines?" lines":"")});
  vs.forEach(function(v){t.appendChild(el("span",{class:"vs"},el("sup",{text:v[0]}),v[1]));t.appendChild(document.createTextNode(" "))});
  return el("div",{class:"lk-preview","aria-label":"Preview"},el("div",{class:"lk-pref",text:"John 1:1-3"}),t)}

// ---------- The "Aa" panel ----------
var panelOpen=null;
function openPanel(onChange){
  if(!window.BibleApp)return;
  var box=el("div",{class:"lk-body"}),prev=null;
  function changed(){try{onChange&&onChange(get())}catch(e){console.error(e)}}
  function draw(soft){
    if(soft){var p=box.querySelector(".lk-preview");if(p)p.replaceWith(preview());changed();return}
    var st=box.parentNode?box.parentNode.scrollTop:0;
    box.textContent="";
    box.appendChild(preview());
    box.appendChild(themeChips(draw));
    box.appendChild(sizeCtl(draw));
    box.appendChild(el("div",{class:"lk-row"},el("div",{class:"lk-lbl",text:"Font"}),fontGrid(draw)));
    box.appendChild(seg("Line spacing",[["compact",lhIcon(3),"Compact"],["normal",lhIcon(5),"Normal"],["relaxed",lhIcon(7),"Relaxed"],["loose",lhIcon(9),"Loose"]],"lh",draw));
    box.appendChild(seg("Margins",[["narrow","Narrow"],["normal","Normal"],["wide","Wide"]],"pad",draw));
    box.appendChild(seg("Text width",[["narrow","Narrow"],["medium","Medium"],["wide","Wide"]],"measure",draw));
    box.appendChild(seg("Alignment",[["left",alIcon(false)+" Left","Left aligned"],["justify",alIcon(true)+" Justified","Justified"]],"align",draw));
    box.appendChild(el("div",{class:"lk-group"},
      toggle("Verse numbers","vnums",null,draw),
      toggle("One verse per line","lines",null,draw),
      toggle("Use this theme for the whole app","app","Today, Notes, Search and More take these colours too",draw)));
    if(window.Pager&&Pager.styleRow){try{box.appendChild(Pager.styleRow())}catch(e){console.error(e)}}
    box.appendChild(el("button",{class:"linkbtn lk-reset",onclick:function(){var keepApp=look.app;for(var k in DEF)look[k]=DEF[k];look.app=keepApp;commit();draw()},text:"Reset to the original look"}));
    if(box.parentNode)box.parentNode.scrollTop=st;
    changed()}
  draw();
  var sh=BibleApp.openSheet(el("div",{class:"lk-head"},el("h3",{text:"Reading appearance"}),el("button",{class:"btn small gold",onclick:function(){BibleApp.closeSheet()},text:"Done"})),box);
  sh.classList.add("lk-sheet");sh.setAttribute("aria-label","Reading appearance");
  if(sh.previousSibling&&sh.previousSibling.classList)sh.previousSibling.classList.add("lk-bg");
  panelOpen=sh;return sh}
function lhIcon(gap){var y=4,s="";for(var i=0;i<3;i++){s+='<path d="M3 '+y+'h18"/>';y+=gap}return '<svg viewBox="0 0 24 '+(y-gap+4)+'" class="lk-ic" aria-hidden="true">'+s+'</svg>'}
function alIcon(j){return '<svg viewBox="0 0 24 20" class="lk-ic" aria-hidden="true"><path d="M3 3h18M3 8h'+(j?18:13)+'M3 13h18M3 18h'+(j?18:10)+'"/></svg>'}

// ---------- More page section ----------
function moreSection(){
  var card=el("section",{class:"card lk-more"});
  function draw(){card.textContent="";
    card.appendChild(el("h3",{text:"Reading appearance"}));
    card.appendChild(themeChips(draw));
    card.appendChild(sizeCtl(function(){}));
    card.appendChild(el("div",{class:"lk-group"},toggle("One verse per line","lines",null,draw),toggle("Use this theme for the whole app","app","Today, Notes, Search and More take these colours too",draw)));
    card.appendChild(el("div",{class:"row"},el("button",{class:"btn small ghost",onclick:function(){openPanel(draw)},html:'<span class="lk-aab" aria-hidden="true">Aa</span> Font, spacing and more'})));
    card.appendChild(el("p",{class:"note",style:"margin:0",text:"Current: "+(look.theme==="auto"?"Auto (Paper by day, Night in dark mode)":THEMES[look.theme].name)+", "+fontOf(look.font).name+", "+look.size+" pt. The reader also has an Aa button at the top."}))}
  draw();return card}

window.Appearance={apply:apply,openPanel:openPanel,get:get,moreSection:moreSection,
  THEMES:THEMES,FONTS:FONTS,readingRoutes:READING_ROUTES};
})();
