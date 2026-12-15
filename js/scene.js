/* Animated book scenes, one per motif (adapted from the progress page). */
window.Scene=(function(){
"use strict";
var cv=null,cx=null,W=0,H=0,cache={},motif="mountain",running=false;
var C={deep:"#070f21",navy:"#0f1f3d",gold:"#c9a24a",pale:"#f0d996",ivory:"#f6f1e4"};
var SKY={mountain:"#263a68",sea:"#163e62",road:"#583e54",light:"#1e2856",flame:"#542828",scroll:"#342e46",city:"#2c305c",desert:"#68423a",garden:"#1a484a",throne:"#3a2862"};
function rng(seed){var s=seed%2147483647;if(s<=0)s+=2147483646;return function(){return (s=s*16807%2147483647)/2147483647}}
function seedOf(m){var n=7;for(var i=0;i<m.length;i++)n=n*31+m.charCodeAt(i);return n}
function bits(m){if(cache[m])return cache[m];var r=rng(seedOf(m)),o={stars:[],b:[],leaf:[],fruit:[],dash:[],emb:[]},i;
  for(i=0;i<110;i++)o.stars.push([r(),r()*.62,r()*1.3+.4,r()*6.3]);
  var x=0;while(x<1.02){var bw=.05+r()*.08;o.b.push([x,bw,.24+r()*.36,r(),r(),r()]);x+=bw}
  for(i=0;i<34;i++)o.leaf.push([r()*6.28,r(),.06+r()*.05,Math.floor(r()*3)]);
  for(i=0;i<16;i++)o.fruit.push([r()*6.28,r()]);
  for(i=0;i<9;i++){var row=[],xx=0;while(xx<.9){var L=.05+r()*.16;row.push([xx,Math.min(L,.98-xx)]);xx+=L+.03}o.dash.push(row)}
  for(i=0;i<60;i++)o.emb.push([r(),r(),.3+r()*.7]);
  return cache[m]=o}
function ridge(base,amp,col,freq,ph,jag){cx.beginPath();cx.moveTo(0,H);for(var i=0;i<=120;i++){var x=W*i/120;cx.lineTo(x,base-amp*(Math.sin(i/120*Math.PI*freq+ph)*.5+.5)-(jag||0)*amp*Math.abs(Math.sin(i*.31+ph*3))*.8)}cx.lineTo(W,H);cx.closePath();cx.fillStyle=col;cx.fill()}
function disc(x,y,r,col,g){var gr=cx.createRadialGradient(x,y,r*.4,x,y,r*(g||3.4));gr.addColorStop(0,"rgba(240,217,150,.55)");gr.addColorStop(1,"rgba(240,217,150,0)");cx.fillStyle=gr;cx.fillRect(x-r*4,y-r*4,r*8,r*8);cx.beginPath();cx.arc(x,y,r,0,7);cx.fillStyle=col||C.pale;cx.fill()}
function mix(k){return "rgb("+Math.round(7+8*k+10*k)+","+Math.round(15+16*k+12*k)+","+Math.round(33+28*k+26*k)+")"}
function draw(t){
  var m=SKY[motif]?motif:"scroll",o=bits(m),i,u=H/270;
  var g=cx.createLinearGradient(0,0,0,H);g.addColorStop(0,C.deep);g.addColorStop(1,SKY[m]);cx.fillStyle=g;cx.fillRect(0,0,W,H);
  o.stars.forEach(function(s){cx.globalAlpha=.3+.35*(Math.sin(t*1.4+s[3])*.5+.5);cx.fillStyle=C.ivory;cx.beginPath();cx.arc(s[0]*W,s[1]*H,s[2]*u,0,7);cx.fill()});cx.globalAlpha=1;
  if(m==="mountain"){disc(W*.72,H*.34,30*u);ridge(H*.78,H*.42,mix(1),2.2,.4,.5);ridge(H*.86,H*.36,mix(.6),3.1,2,.5);ridge(H*.98,H*.22,mix(.2),4,4,.3)}
  else if(m==="sea"){disc(W*.26,H*.28,26*u);for(i=0;i<6;i++){if(i===1){var bx=W*.62,by=H*.63+Math.sin(t*1.1)*3*u;cx.fillStyle=C.deep;cx.beginPath();cx.moveTo(bx-46*u,by);cx.lineTo(bx+46*u,by);cx.lineTo(bx+32*u,by+17*u);cx.lineTo(bx-32*u,by+17*u);cx.fill();cx.fillRect(bx-1.5*u,by-64*u,3*u,64*u);cx.fillStyle=C.gold;cx.beginPath();cx.moveTo(bx+3*u,by-61*u);cx.lineTo(bx+42*u,by-8*u);cx.lineTo(bx+3*u,by-8*u);cx.fill()}ridge(H*(.6+i*.075),H*.035,mix(1-i*.17),9+i*2,i*1.3+t*(.5+i*.12))}}
  else if(m==="road"){disc(W*.5,H*.5,34*u,"#ecbe78");ridge(H*.72,H*.2,mix(1),2.5,1);ridge(H*.84,H*.2,mix(.55),3.2,3);cx.beginPath();var L=[],R=[];for(i=0;i<=60;i++){var q=i/60,px=W*.5+W*.16*Math.sin(q*5.2)*q,py=H*(.62+.4*q),pw=2*u+40*u*q*q;L.push([px-pw,py]);R.push([px+pw,py])}cx.moveTo(L[0][0],L[0][1]);L.forEach(function(p){cx.lineTo(p[0],p[1])});R.reverse().forEach(function(p){cx.lineTo(p[0],p[1])});cx.closePath();cx.fillStyle="rgba(201,162,74,.85)";cx.fill()}
  else if(m==="light"){var lx=W*.5,ly=H*.44;disc(lx,ly,20*u,C.ivory,9+Math.sin(t)*.8);cx.strokeStyle="rgba(240,217,150,.38)";cx.lineWidth=2*u;for(i=0;i<24;i++){var a=i*Math.PI/12+t*.04,len=(i%2?130:230)*u*(1+.06*Math.sin(t*1.3+i));cx.beginPath();cx.moveTo(lx,ly);cx.lineTo(lx+Math.cos(a)*len,ly+Math.sin(a)*len);cx.stroke()}ridge(H,H*.14,mix(.3),2,.5)}
  else if(m==="flame"){for(i=0;i<7;i++){var fx=W*(.2+i*.1),fh=H*(.38+.2*o.emb[i][0])*(1+.09*Math.sin(t*4+i*1.7)),fw=30*u,sw=Math.sin(t*3+i)*6*u;var fg=cx.createRadialGradient(fx,H-fh*.4,4,fx,H-fh*.4,80*u);fg.addColorStop(0,"rgba(230,120,50,.5)");fg.addColorStop(1,"rgba(230,120,50,0)");cx.fillStyle=fg;cx.fillRect(fx-90*u,H-fh-60*u,180*u,fh+60*u);cx.fillStyle="#e28a34";cx.beginPath();cx.moveTo(fx-fw,H);cx.quadraticCurveTo(fx-fw*.9,H-fh*.5,fx+sw,H-fh);cx.quadraticCurveTo(fx+fw*.9,H-fh*.5,fx+fw,H);cx.fill();cx.fillStyle=C.pale;cx.beginPath();cx.moveTo(fx-fw*.5,H);cx.quadraticCurveTo(fx-fw*.4,H-fh*.3,fx+sw*.5,H-fh*.6);cx.quadraticCurveTo(fx+fw*.4,H-fh*.3,fx+fw*.5,H);cx.fill()}o.emb.forEach(function(e){var ey=((e[1]-t*.05*e[2])%1+1)%1;cx.globalAlpha=ey;cx.fillStyle="#f0b45a";cx.fillRect(e[0]*W+Math.sin(t+e[1]*9)*8*u,ey*H*.9,2.2*u,2.2*u)});cx.globalAlpha=1}
  else if(m==="scroll"){var x0=W*.2,x1=W*.8,y0=H*.2;cx.fillStyle="#ece0c4";cx.fillRect(x0,y0,x1-x0,H);cx.fillStyle=C.gold;[x0,x1].forEach(function(xx){cx.beginPath();cx.roundRect(xx-13*u,y0-10*u,26*u,H,13*u);cx.fill()});var tot=0;o.dash.forEach(function(r){tot+=r.length});var shown=(t*5)%(tot+25),n=0;cx.strokeStyle="rgba(70,58,60,.75)";cx.lineWidth=2.6*u;cx.lineCap="round";o.dash.forEach(function(r,ri){var y=y0+(30+ri*22)*u;if(y>H-8)return;r.forEach(function(dd){if(n++<shown){var a0=x0+36*u+dd[0]*(x1-x0-72*u);cx.beginPath();cx.moveTo(a0,y);cx.lineTo(a0+dd[1]*(x1-x0-72*u),y);cx.stroke()}})});disc(W*.9,H*.3,13*u)}
  else if(m==="city"){disc(W*.8,H*.26,22*u);o.b.forEach(function(b){var bx2=b[0]*W,bw=b[1]*W+1,bh=b[2]*H*.9,col=mix(b[3]<.33?.35:b[3]<.66?.6:.9);cx.fillStyle=col;cx.fillRect(bx2,H-bh,bw,bh);for(var c2=0;c2<bw-8*u;c2+=20*u)cx.fillRect(bx2+c2,H-bh-9*u,11*u,9*u);cx.fillStyle=C.gold;cx.globalAlpha=.55+.45*Math.sin(t*.8+b[4]*20);cx.fillRect(bx2+bw*(.2+b[4]*.5),H-(22+b[5]*40)*u,7*u,12*u);cx.globalAlpha=1})}
  else if(m==="desert"){var px2=W*.7,fl=.85+.15*Math.sin(t*2.2);var pg=cx.createLinearGradient(px2-36*u,0,px2+36*u,0);pg.addColorStop(0,"rgba(240,160,80,0)");pg.addColorStop(.5,"rgba(248,222,160,"+fl+")");pg.addColorStop(1,"rgba(240,160,80,0)");cx.fillStyle=pg;cx.fillRect(px2-36*u,0,72*u,H*.82);ridge(H*.82,H*.16,"#96684a",1.6,.3);ridge(H*.92,H*.16,"#6c4a3a",2.3,2.2);ridge(H*1.02,H*.14,"#402e30",3,4.1)}
  else if(m==="garden"){disc(W*.2,H*.26,22*u);ridge(H*.84,H*.14,mix(1),2,1);ridge(H*.96,H*.12,mix(.4),2.8,3);var tx=W*.64,ty=H*.86;cx.fillStyle=C.deep;cx.beginPath();cx.moveTo(tx-12*u,ty);cx.lineTo(tx-5*u,ty-90*u);cx.lineTo(tx+5*u,ty-90*u);cx.lineTo(tx+12*u,ty);cx.fill();var cols=["#226054","#307660","#184c46"];o.leaf.forEach(function(l,li){var rr=l[1]*70*u,sway=Math.sin(t*.8+li)*1.5*u;cx.fillStyle=cols[l[3]];cx.beginPath();cx.arc(tx+Math.cos(l[0])*rr*1.25+sway,ty-128*u+Math.sin(l[0])*rr*.8,l[2]*320*u,0,7);cx.fill()});o.fruit.forEach(function(f,fi){var rr=f[1]*66*u;cx.globalAlpha=.6+.4*Math.sin(t*1.2+fi);cx.fillStyle=C.gold;cx.beginPath();cx.arc(tx+Math.cos(f[0])*rr*1.2,ty-128*u+Math.sin(f[0])*rr*.75,4*u,0,7);cx.fill()});cx.globalAlpha=1}
  else{var ox=W*.5,oy=H*1.02;var tg=cx.createRadialGradient(ox,H*.72,10,ox,H*.72,200*u);tg.addColorStop(0,"rgba(240,217,150,"+(.4+.12*Math.sin(t*1.2))+")");tg.addColorStop(1,"rgba(240,217,150,0)");cx.fillStyle=tg;cx.fillRect(0,0,W,H);[C.pale,C.gold,"#96c4aa","#84a0d6","#aa84d2"].forEach(function(col,k){cx.strokeStyle=col;cx.globalAlpha=.7+.3*Math.sin(t*1.1-k*.6);cx.lineWidth=8*u;cx.beginPath();cx.arc(ox,oy,(165+k*29)*u,Math.PI,2*Math.PI);cx.stroke()});cx.globalAlpha=1;for(i=0;i<7;i++){cx.globalAlpha=.7+.3*Math.sin(t*3+i*2);cx.fillStyle=C.pale;cx.beginPath();cx.arc(ox+(i-3)*60*u,H*.88,6*u,0,7);cx.fill()}cx.globalAlpha=1}
}
function size(){if(!cv)return;var r=cv.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);W=Math.max(1,r.width);H=Math.max(1,r.height);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);cx.setTransform(dpr,0,0,dpr,0,0)}
var still=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function loop(ms){if(!cv||!cv.isConnected){running=false;return}draw(ms/1000);if(!still&&!document.hidden)requestAnimationFrame(loop);else running=false}
function kick(){if(!running&&cv&&cv.isConnected){running=true;requestAnimationFrame(loop)}}
window.addEventListener("resize",function(){size();if(still&&cv)draw(3)});
document.addEventListener("visibilitychange",function(){if(!document.hidden)kick()});
return {attach:function(canvas,m){cv=canvas;cx=cv.getContext("2d");motif=m||"scroll";size();if(still)draw(3);kick()}};
})();
