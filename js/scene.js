/* Hero scenes: layered, softly animated illustrations, one family per book motif.
   Scene.attach(canvas, motif [, {book, bookNo}])  – the optional third argument varies the
   scene per book (time of day, landscape, small details) so 66 books don't look like 10.
   Static layers are painted once into offscreen canvases; each frame only composites them
   (with a little scroll parallax) and draws the small moving parts. Runs at ~24 fps, drops
   to 12 fps when idle, pauses when off screen or in the background, and draws one still
   frame when the phone asks for reduced motion. */
window.Scene=(function(){
"use strict";
var FPS=24,IDLE_FPS=12,IDLE_MS=40000,DPR_CAP=2;
var RM=window.matchMedia?window.matchMedia("(prefers-reduced-motion: reduce)"):null;
function still(){return !!(RM&&RM.matches)}
var IVORY="#f6f1e4",PALE="#f0d996",GOLD="#c9a24a";
var TINT={mountain:"#263a68",sea:"#163e62",road:"#583e54",light:"#1e2856",flame:"#542828",scroll:"#342e46",city:"#2c305c",desert:"#68423a",garden:"#1a484a",throne:"#3a2862"};

/* ---------- small helpers ---------- */
function hx(c){if(typeof c!=="string")return c;if(c[0]!=="#"){var m=c.match(/[\d.]+/g);return [+m[0],+m[1],+m[2]]}var n=parseInt(c.slice(1),16);return [n>>16&255,n>>8&255,n&255]}
function mx(a,b,t){a=hx(a);b=hx(b);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
function rgba(c,a){c=hx(c);return "rgba("+Math.round(c[0])+","+Math.round(c[1])+","+Math.round(c[2])+","+(a==null?1:a)+")"}
function rng(seed){var s=Math.abs(Math.floor(seed))%2147483647;if(s<=0)s+=2147483646;return function(){return (s=s*16807%2147483647)/2147483647}}
function hash(str){var n=7;str=String(str);for(var i=0;i<str.length;i++)n=(n*31+str.charCodeAt(i))%2147483647;return n}
function noise(r){var v=[];for(var i=0;i<256;i++)v.push(r());return function(x){var i=Math.floor(x),f=x-i,a=v[i&255],b=v[(i+1)&255];f=f*f*(3-2*f);return a+(b-a)*f}}
function fbm(n,x,oct,ridged){var s=0,a=1,f=1,t=0;for(var i=0;i<oct;i++){var v=n(x*f+i*17.3);if(ridged)v=1-Math.abs(v*2-1);s+=a*v;t+=a;a*=.5;f*=2.03}return s/t}
var made=null;
function canvas(w,h,keep){var c=document.createElement("canvas");c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));if(made&&!keep)made.push(c);return c}
// iOS keeps canvas memory until garbage collection; give it back as soon as a scene is done
function release(I){(I.cans||[]).forEach(function(c){c.width=c.height=0});I.cans=[]}
var glowCache={};
function glowSprite(col){var k=String(col);if(glowCache[k])return glowCache[k];var c=canvas(64,64,1),x=c.getContext("2d"),g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,rgba(col,1));g.addColorStop(.25,rgba(col,.55));g.addColorStop(.6,rgba(col,.14));g.addColorStop(1,rgba(col,0));x.fillStyle=g;x.fillRect(0,0,64,64);return glowCache[k]=c}
function glow(x,cx,cy,rad,col,a){if(a<=0)return;var o=x.globalAlpha;x.globalAlpha=o*a;x.drawImage(glowSprite(col),cx-rad,cy-rad,rad*2,rad*2);x.globalAlpha=o}
var tile=null;
function noiseTile(){if(tile)return tile;tile=canvas(128,128,1);var x=tile.getContext("2d"),d=x.createImageData(128,128),r=rng(99);
  for(var i=0;i<d.data.length;i+=4){var v=r()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}x.putImageData(d,0,0);return tile}

/* Times of day. sky: top → horizon. land: darkest silhouette. haze: far hills. rim: lit edges. */
var TIMES={
  night:{sky:["#030816","#0a1631","#182b54","#2c406e"],glow:"#c9d6f2",sun:"#f4ecd6",haze:"#1c2b52",land:"#050c1d",rim:"#7f97cc",stars:1,body:"moon"},
  dawn:{sky:["#0a1430","#273a6c","#7b628a","#e9ad7c"],glow:"#ffd49a",sun:"#fff3d6",haze:"#7a6b8e",land:"#0a1330",rim:"#ffc78c",stars:.35,body:"sun"},
  dusk:{sky:["#0a1129","#36295a","#9e5470","#f2a560"],glow:"#ffb36c",sun:"#ffe6b8",haze:"#7d4d69",land:"#0c1029",rim:"#ffab70",stars:.22,body:"sun"},
  gold:{sky:["#122249","#3b4f80","#a98a74","#f2cf8c"],glow:"#ffe1a0",sun:"#fff7e0",haze:"#8c8290",land:"#0f1934",rim:"#ffd894",stars:0,body:"sun"}
};
function palette(time,motif){var b=TIMES[time]||TIMES.night,t=TINT[motif]||"#263a68",P={};for(var k in b)P[k]=b[k];
  P.sky=[b.sky[0],rgba(mx(b.sky[1],t,.35)),rgba(mx(b.sky[2],t,.22)),b.sky[3]];P.haze=rgba(mx(b.haze,t,.3));P.time=time;return P}

/* ---------- layers ---------- */
function mk(I,top,bot){var m=I.m,c=canvas((I.W+2*m)*I.dpr,(bot-top)*I.dpr),x=c.getContext("2d");x.setTransform(I.dpr,0,0,I.dpr,m*I.dpr,-top*I.dpr);return {c:c,x:x,top:top,h:bot-top}}
function grain(I,L,a){var x=L.x;x.save();x.globalCompositeOperation="source-atop";x.globalAlpha=a;x.fillStyle=x.createPattern(noiseTile(),"repeat");x.fillRect(-I.m,L.top,I.W+2*I.m,L.h);x.restore()}
function layer(I,top,d,paint,alpha){var L=mk(I,top,I.H+I.m);paint(L.x,L);I.items.push({L:L,d:d,a:alpha});return L}
function dyn(I,d,f){I.items.push({f:f,d:d})}

/* profile: y(x) for a ridge line */
function prof(I,base,amp,freq,oct,ridged){var n=noise(I.r),off=I.r()*50,W=I.W;return function(x){return base-amp*fbm(n,x/W*freq+off,oct,ridged)}}
function ridge(I,x,p,top,col,rim,rimA,bot){var W=I.W,m=I.m,i,y0=1e9;x.beginPath();x.moveTo(-m,I.H+m);for(i=-m;i<=W+m;i+=2){var y=p(i);if(y<y0)y0=y;x.lineTo(i,y)}x.lineTo(W+m,I.H+m);x.closePath();
  var g=x.createLinearGradient(0,y0,0,bot||I.H);g.addColorStop(0,rgba(top));g.addColorStop(1,rgba(col));x.fillStyle=g;x.fill();
  if(rim){x.beginPath();for(i=-m;i<=W+m;i+=2)i===-m?x.moveTo(i,p(i)+.6):x.lineTo(i,p(i)+.6);x.strokeStyle=rgba(rim,rimA||.35);x.lineWidth=1.1;x.stroke()}}

/* silhouette with a lit rim: draws shape twice, the first in the rim colour nudged toward the light */
function sil(x,shape,col,rim,dx,dy){if(rim){x.save();x.translate(dx||0,dy||0);x.fillStyle=rim;x.strokeStyle=rim;shape(x);x.restore()}x.fillStyle=col;x.strokeStyle=col;shape(x)}

/* ---------- reusable painters ---------- */
function paintSky(I,P,o){var W=I.W,H=I.H;return layer(I,-H*.5,0,function(x){
  var hz=o.hz*H,s=P.sky,g=x.createLinearGradient(0,-H*.5,0,hz),r=I.r,i;
  g.addColorStop(0,s[0]);g.addColorStop(.45,s[1]);g.addColorStop(.8,s[2]);g.addColorStop(1,s[3]);
  x.fillStyle=g;x.fillRect(-I.m,-H*.5,W+2*I.m,hz+H*.5);x.fillStyle=s[3];x.fillRect(-I.m,hz-1,W+2*I.m,H+I.m-hz+1);
  x.save();x.translate(o.bx*W,hz);x.scale(1,.42);glow(x,0,0,W*1.05,P.glow,P.time==="night"?.22:.55);x.restore();
  var n=Math.round(W*H/380*P.stars);I.stars=[];
  for(i=0;i<n;i++){var sx=r()*W,sy=-H*.5+r()*(hz*.95+H*.5),fade=Math.max(0,1-Math.max(0,sy)/(hz*.95)),a=(.15+.55*r()*r())*fade*P.stars,sz=.35+r()*.7;
    if(a<.02)continue;if(r()<.08&&sy>-H*.1){I.stars.push({x:sx,y:sy,r:1+r()*1.6,p:r()*6.3,s:.6+r()*1.6,a:Math.min(1,a*2.2+.25)});continue}
    x.fillStyle=rgba(IVORY,a);x.beginPath();x.arc(sx,sy,sz,0,7);x.fill()}
  if(o.body){var bx=o.bx*W,by=o.by*H,br=(o.br||14)*I.u;
    if(o.body==="sun"){glow(x,bx,by,br*10,P.glow,.5);glow(x,bx,by,br*3.4,P.sun,.85);x.fillStyle=rgba(P.sun);x.beginPath();x.arc(bx,by,br,0,7);x.fill()}
    else{glow(x,bx,by,br*8,"#cdd9f5",.3);glow(x,bx,by,br*2.6,IVORY,.35);var mg=x.createRadialGradient(bx-br*.3,by-br*.3,br*.1,bx,by,br);mg.addColorStop(0,"#fbf6e8");mg.addColorStop(1,"#dcd4bd");
      x.fillStyle=mg;x.beginPath();x.arc(bx,by,br,0,7);x.fill();x.fillStyle="rgba(150,140,120,.18)";[[-.3,-.2,.28],[.25,.15,.2],[-.05,.38,.16],[.35,-.3,.12]].forEach(function(c){x.beginPath();x.arc(bx+c[0]*br,by+c[1]*br,c[2]*br,0,7);x.fill()})}}
  grain(I,arguments[1],.022)})}
function starsDyn(I){if(!I.stars||!I.stars.length)return;dyn(I,0,function(x,t){for(var i=0;i<I.stars.length;i++){var s=I.stars[i],a=s.a*(.55+.45*Math.sin(t*s.s+s.p));
  glow(x,s.x,s.y,s.r*4*I.u,IVORY,a*.5);x.fillStyle=rgba(IVORY,a);x.fillRect(s.x-.6,s.y-.6,1.2,1.2);
  if(s.r>2.2){x.strokeStyle=rgba(IVORY,a*.35);x.lineWidth=.6;x.beginPath();x.moveTo(s.x-s.r*3,s.y);x.lineTo(s.x+s.r*3,s.y);x.moveTo(s.x,s.y-s.r*3);x.lineTo(s.x,s.y+s.r*3);x.stroke()}}})}
function rays(I,P,bx,by,n,len,a,d){var R=Math.ceil(len),q=.25,c=canvas(R*2*q,R*2*q),x=c.getContext("2d"),r=I.r;x.scale(q,q);x.translate(R,R);x.globalCompositeOperation="lighter";
  for(var i=0;i<n;i++){var an=r()*Math.PI*2,w=.012+r()*.05,g=x.createRadialGradient(0,0,0,0,0,R*(.5+r()*.5));g.addColorStop(0,rgba(P.glow,.22));g.addColorStop(.3,rgba(P.glow,.08));g.addColorStop(1,rgba(P.glow,0));
    x.fillStyle=g;x.beginPath();x.moveTo(0,0);x.arc(0,0,R,an-w,an+w);x.closePath();x.fill()}
  dyn(I,d||0,function(x2,t){x2.save();x2.translate(bx,by);x2.rotate(Math.sin(t*.045)*.05+t*.003);x2.globalCompositeOperation="lighter";x2.globalAlpha=a*(.8+.2*Math.sin(t*.35));x2.drawImage(c,-R,-R,R*2,R*2);x2.restore()})}
function cloudSprite(I,w,h,lit,shade,dens){var q=.5,c=canvas((w+40)*q,(h+40)*q),x=c.getContext("2d"),r=I.r,n=Math.round(22*(dens||1));x.scale(q,q);x.translate(20,20);
  // long, soft streaks: shaded body, then a lit upper edge
  for(var i=0;i<n;i++){var px=w*(.08+.84*r()),fall=1-Math.pow(Math.abs(px/w-.5)*2,2),py=h*(.45+.3*r()),rr=h*(.3+.45*r())*(.35+.65*fall);
    x.save();x.translate(px,py);x.scale(2.2,1);var g=x.createRadialGradient(0,0,0,0,0,rr);g.addColorStop(0,rgba(shade,.22));g.addColorStop(1,rgba(shade,0));x.fillStyle=g;x.fillRect(-rr,-rr,rr*2,rr*2);x.restore()}
  for(i=0;i<n*.6;i++){px=w*(.12+.76*r());fall=1-Math.pow(Math.abs(px/w-.5)*2,2);py=h*(.3+.2*r());rr=h*(.18+.3*r())*(.3+.7*fall);
    x.save();x.translate(px,py);x.scale(2.6,1);g=x.createRadialGradient(0,0,0,0,0,rr);g.addColorStop(0,rgba(lit,.2));g.addColorStop(1,rgba(lit,0));x.fillStyle=g;x.fillRect(-rr,-rr,rr*2,rr*2);x.restore()}
  c.q=q;return c}
function clouds(I,P,n,y0,y1,d,opts){opts=opts||{};var W=I.W,u=I.u,r=I.r,cl=[];for(var i=0;i<n;i++){var w=(90+r()*140)*u*(opts.scale||1),h=w*(.22+r()*.1);
    cl.push({c:cloudSprite(I,w,h,opts.lit||P.rim,opts.shade||rgba(mx(P.haze,P.sky[2],.4)),opts.dens),x:r()*(W+w),y:y0+(y1-y0)*r(),w:w,s:(1.2+r()*2.2)*(opts.speed||1),a:(opts.a||.8)*(.6+.4*r())})}
  dyn(I,d,function(x,t){for(var i=0;i<cl.length;i++){var c=cl[i],span=W+c.w+80,px=((c.x+t*c.s)%span+span)%span-c.w-40;x.globalAlpha=c.a;x.drawImage(c.c,px-20,c.y-20,c.c.width/c.c.q,c.c.height/c.c.q);x.globalAlpha=1}})}
function motes(I,n,col,y0,y1,d,big){var r=I.r,W=I.W,u=I.u,m=[];for(var i=0;i<n;i++)m.push([r()*W,y0+r()*(y1-y0),(.6+r()*1.4)*(big||1),r()*6.3,.3+r()*.7]);
  dyn(I,d,function(x,t){x.save();x.globalCompositeOperation="lighter";for(var i=0;i<m.length;i++){var p=m[i],span=y1-y0,yy=y0+(((p[1]-y0-t*4*p[4]*u)%span)+span)%span,xx=p[0]+Math.sin(t*.5*p[4]+p[3])*8*u,
    a=(.35+.65*Math.max(0,Math.sin(t*.8*p[4]+p[3])))*Math.min(1,(yy-y0)/(span*.2));glow(x,xx,yy,p[2]*5*u,col,a*.55);x.fillStyle=rgba(col,a*.9);x.beginPath();x.arc(xx,yy,p[2]*.6*u,0,7);x.fill()}x.restore()})}
function birds(I,n,col,y0,y1,d){var r=I.r,W=I.W,u=I.u,b=[];for(var i=0;i<n;i++)b.push([r()*W,y0+r()*(y1-y0),(3+r()*2.5)*u,r()*6.3,4+r()*5]);
  dyn(I,d,function(x,t){x.strokeStyle=rgba(col,.75);x.lineWidth=1.1*u;x.lineCap="round";x.beginPath();for(var i=0;i<b.length;i++){var p=b[i],span=W+60,xx=((p[0]+t*p[4])%span)-30,yy=p[1]+Math.sin(t*.4+p[3])*4*u,f=Math.sin(t*5+p[3])*p[2]*.55,s=p[2];
    x.moveTo(xx-s,yy-f);x.quadraticCurveTo(xx-s*.4,yy-f*.2-s*.25,xx,yy);x.quadraticCurveTo(xx+s*.4,yy-f*.2-s*.25,xx+s,yy-f)}x.stroke()})}
function fog(I,P,y,n,d,a){var r=I.r,W=I.W,u=I.u,f=[];for(var i=0;i<n;i++){var w=(160+r()*200)*u,h=w*.12,c=canvas(w,h*2),x=c.getContext("2d");x.translate(w/2,h);x.scale(1,.12);
    var g=x.createRadialGradient(0,0,0,0,0,w/2);g.addColorStop(0,rgba(P.haze,.55));g.addColorStop(1,rgba(P.haze,0));x.fillStyle=g;x.beginPath();x.arc(0,0,w/2,0,7);x.fill();f.push({c:c,x:r()*W,y:y+(r()-.5)*14*u,w:w,h:h,s:2+r()*3})}
  dyn(I,d,function(x,t){x.globalAlpha=a;for(var i=0;i<f.length;i++){var o=f[i],span=W+o.w,px=((o.x+t*o.s)%span)-o.w*.5;x.drawImage(o.c,px-o.w/2,o.y-o.h)}x.globalAlpha=1})}
/* water plane with a shimmering reflection column */
function water(I,P,hz,refX,d,opts){opts=opts||{};var W=I.W,H=I.H,u=I.u,r=I.r;
  layer(I,hz-2,d,function(x){var g=x.createLinearGradient(0,hz,0,H);g.addColorStop(0,rgba(mx(P.sky[3],P.haze,.5)));g.addColorStop(.25,rgba(mx(P.haze,P.land,.45)));g.addColorStop(1,rgba(P.land));
    x.fillStyle=g;x.fillRect(-I.m,hz,W+2*I.m,H+I.m-hz);x.save();x.translate(refX,hz);x.scale(.22,1.1);glow(x,0,0,(H-hz)*1.2,opts.col||P.glow,P.time==="night"?.35:.55);x.restore();
    x.fillStyle=rgba(opts.col||P.glow,.5);x.fillRect(-I.m,hz,W+2*I.m,.8)});
  var ds=[],y=hz+1.5;while(y<H+4){var k=(y-hz)/(H-hz),cnt=Math.round(W/22*(1-k*.4));for(var i=0;i<cnt;i++){var px=r()*W,near=Math.abs(px-refX)<(18+k*80)*u*(.6+r()*.8);ds.push([px,y,(4+k*30*r())*u,r()*6.3,.8+r()*1.8,near?.7:.16+r()*.12,k])}y+=1.2+k*7*u}
  var col=opts.col||P.glow,dark=rgba(mx(P.land,"#000",.3),.5);
  dyn(I,d,function(x,t){for(var i=0;i<ds.length;i++){var s=ds[i],a=s[5]*(.5+.5*Math.sin(t*s[4]+s[3]+s[0]*.02));if(a<.04)continue;var dx=Math.sin(t*.6+s[1]*.3)*3*u*s[6];x.fillStyle=rgba(col,a);x.fillRect(s[0]+dx,s[1],s[2],Math.max(.6,s[6]*1.6*u))}
    x.fillStyle=dark;for(i=0;i<ds.length;i+=3){var q=ds[i];x.fillRect(q[0]+q[2]*1.3-Math.sin(t*.5+q[3])*4*u,q[1]+1,q[2]*.8,Math.max(.5,q[6]*1.2*u))}})}

/* ---------- silhouettes ---------- */
function oliveShape(px,py,s,r){var cl=[],lv=[],i,k,nc=3+Math.floor(r()*3),tw=(r()-.5)*5*s,top=py-9*s;
  for(i=0;i<nc;i++){var a=-Math.PI/2+(i-(nc-1)/2)*.75+(r()-.5)*.5,cx=px+tw+Math.cos(a)*10*s,cy=py-15*s+Math.sin(a)*5*s-r()*2*s;cl.push([cx,cy,(5.5+r()*4)*s,(3+r()*2)*s])}
  cl.forEach(function(c){for(k=0;k<34;k++){var a=r()*6.283,d=Math.sqrt(r());lv.push([c[0]+Math.cos(a)*d*c[2],c[1]+Math.sin(a)*d*c[3],(.8+r()*1.2)*s,r()*3])}});
  return function(x){x.beginPath();x.moveTo(px-3*s,py);x.bezierCurveTo(px-1*s,py-3*s,px-3.5*s+tw*.4,py-6*s,px-1.4*s+tw*.6,top);x.lineTo(px+1.2*s+tw*.6,top);x.bezierCurveTo(px+2.4*s+tw*.3,py-5*s,px+1*s,py-3*s,px+3.2*s,py);x.closePath();x.fill();
    x.lineCap="round";x.lineWidth=1.1*s;x.beginPath();cl.forEach(function(c){x.moveTo(px+tw*.6,top+1*s);x.quadraticCurveTo((px+tw*.6+c[0])/2,top-1*s,c[0],c[1]+c[3]*.4)});x.stroke();
    x.beginPath();for(var k=0;k<lv.length;k++){var b=lv[k];x.moveTo(b[0]+b[2]*1.5,b[1]);x.ellipse(b[0],b[1],b[2]*1.5,b[2]*.75,b[3],0,7)}x.fill()}}
function cypressShape(px,py,h,w){return function(x){x.beginPath();x.moveTo(px-w*.5,py);x.bezierCurveTo(px-w*.8,py-h*.35,px-w*.35,py-h*.8,px,py-h);x.bezierCurveTo(px+w*.35,py-h*.8,px+w*.8,py-h*.35,px+w*.5,py);x.closePath();x.fill()}}
function palmShape(px,py,h,s,lean){return function(x){x.lineCap="round";x.lineWidth=2.2*s;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+lean*.3,py-h*.6,px+lean,py-h);x.stroke();var tx=px+lean,ty=py-h;
  for(var i=0;i<8;i++){var a=-Math.PI*.95+i*Math.PI*.27+(i%2)*.15,l=(10+(i%3)*3)*s,ex=tx+Math.cos(a)*l,ey=ty+Math.sin(a)*l*.6+l*.55;x.beginPath();x.moveTo(tx,ty);x.quadraticCurveTo(tx+Math.cos(a)*l*.6,ty+Math.sin(a)*l*.9-2*s,ex,ey);x.quadraticCurveTo(tx+Math.cos(a)*l*.5,ty+Math.sin(a)*l*.5,tx,ty+1);x.fill()}}}
function figureShape(px,py,h,dir,staff){var s=h/22;return function(x){x.beginPath();x.arc(px+dir*.6*s,py-19.5*s,2.3*s,0,7);x.fill();x.beginPath();x.moveTo(px-2.6*s+dir*.5*s,py-17*s);x.quadraticCurveTo(px+dir*3*s,py-17.5*s,px+3*s+dir*.8*s,py-15*s);
  x.lineTo(px+4.6*s+dir*1.2*s,py);x.lineTo(px-4.4*s+dir*.4*s,py);x.closePath();x.fill();if(staff){x.lineWidth=.9*s;x.beginPath();x.moveTo(px+dir*5.5*s,py);x.lineTo(px+dir*6.3*s,py-23*s);x.stroke()}}}
function houseShape(px,py,w,h,dome){return function(x){x.fillRect(px,py-h,w,h);x.fillRect(px-.6,py-h-1.2,w+1.2,1.6);if(dome){x.beginPath();x.arc(px+w/2,py-h,w*.32,Math.PI,0);x.fill()}}}

/* a field of grain bending in the breeze, rim-lit by the light */
function grainField(I,P,b0,lx,dk,lt){var W=I.W,H=I.H,u=I.u,r=I.r;
  var st=[],n=Math.round(W/2.4);for(var i=0;i<n;i++){var sx=r()*W,base=H*(b0+r()*(1.02-b0)),hh=(16+r()*24)*u*(.6+.5*(base-H*b0)/(H*(1.02-b0)));st.push([sx,base,hh,r()*6.3,(r()-.5)*4*u])}
  st.sort(function(a,b){return a[1]-b[1]});
  layer(I,H*(b0-.1),.85,function(x){var g=x.createLinearGradient(0,H*(b0-.02),0,H);g.addColorStop(0,rgba(mx(P.land,P.haze,.2)));g.addColorStop(1,rgba(P.land));x.fillStyle=g;x.beginPath();x.moveTo(-I.m,H+I.m);for(var k=-I.m;k<=W+I.m;k+=4)x.lineTo(k,H*b0+Math.sin(k*.02)*3*u);x.lineTo(W+I.m,H+I.m);x.fill()});
  var dark=rgba(dk),lit=rgba(lt,.8);
  dyn(I,.85,function(x,t){x.lineWidth=.8*u;x.lineCap="round";var heads=[];x.strokeStyle=dark;x.beginPath();for(var i=0;i<st.length;i++){var s=st[i],sw=Math.sin(t*1.1+s[0]*.015+s[3]*.2)*4*u+s[4],tx=s[0]+sw,ty=s[1]-s[2];x.moveTo(s[0],s[1]);x.quadraticCurveTo(s[0]+sw*.2,s[1]-s[2]*.5,tx,ty);heads.push(tx,ty,sw)}x.stroke();
    x.fillStyle=dark;x.beginPath();for(i=0;i<heads.length;i+=3){x.moveTo(heads[i]+1.4*u,heads[i+1]);x.ellipse(heads[i],heads[i+1]-2.5*u,1.3*u,3.6*u,heads[i+2]*.04,0,7)}x.fill();
    x.fillStyle=lit;x.beginPath();for(i=0;i<heads.length;i+=3){var hx2=heads[i]+(lx>heads[i]?.6:-.6)*u;x.moveTo(hx2,heads[i+1]-5.8*u);x.ellipse(hx2,heads[i+1]-3.2*u,.5*u,2.6*u,heads[i+2]*.04,0,7)}x.fill()});
}
/* ---------- scenes ---------- */
var B={};
function ground(I,P,p,d,rim,rimA,shade){layer(I,I.H*.25,d,function(x,L){ridge(I,x,p,mx(P.land,P.haze,shade||.15),P.land,rim,rimA);grain(I,L,.035)})}

B.mountain=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,sx=f.sx!=null?f.sx:.66+r()*.2,hz=.56,night=P.body==="moon";
  var crag=f.crag?1.35:1,pv=prof(I,H*.5,H*.2*crag,3,5,true),sy=night?.2:(pv(sx*W)-4*I.u)/H;
  paintSky(I,P,{hz:hz,bx:sx,by:sy,br:night?11:15,body:P.body});starsDyn(I);
  if(!night)rays(I,P,sx*W,sy*H,30,H*1.5,.8,0);
  clouds(I,P,3,H*.04,H*.3,.05,{a:.8});
  layer(I,H*.02,.06,function(x){ridge(I,x,pv,mx(P.haze,P.sky[3],.4),mx(P.haze,P.sky[3],.15),P.rim,.6,H*.6)});
  fog(I,P,H*.5,3,.08,.6);
  var pf=prof(I,H*.58,H*.24*crag,2.2,5,true);layer(I,H*.1,.14,function(x){ridge(I,x,pf,mx(P.haze,P.land,.3),mx(P.haze,P.land,.62),P.rim,.45,H*.66);
    x.save();x.globalCompositeOperation="source-atop";var g=x.createLinearGradient(sx*W-W*.45,0,sx*W+W*.25,0);g.addColorStop(0,rgba(P.rim,0));g.addColorStop(.7,rgba(P.rim,.14));g.addColorStop(1,rgba(P.rim,0));x.fillStyle=g;x.fillRect(-I.m,0,W+2*I.m,H);x.restore()});
  fog(I,P,H*.6,4,.2,.8);
  var pm=prof(I,H*.645,H*.07,3.2,4);layer(I,H*.3,.35,function(x){ridge(I,x,pm,mx(P.haze,P.land,.6),mx(P.haze,P.land,.8),P.rim,.3)});
  if(f.lake)water(I,P,H*.625,sx*W,.4);
  if(f.tower){var tx=W*.8,ty=pm(tx);layer(I,H*.2,.35,function(x){sil(x,function(x){x.fillRect(tx-5*u,ty-24*u,10*u,26*u);x.fillRect(tx-7*u,ty-27*u,14*u,4*u);for(var k=0;k<3;k++)x.fillRect(tx-7*u+k*5*u,ty-30*u,3*u,3*u)},rgba(mx(P.haze,P.land,.75)),rgba(P.rim,.6),.8,-.6);
    x.fillStyle="rgba(255,200,120,.8)";x.fillRect(tx-1*u,ty-18*u,2*u,3*u)})}
  var pn=prof(I,H*.8,H*.16,2,3),trees=[];for(var i=0;i<5;i++){var tx2=W*(.42+i*.13+r()*.08);trees.push([tx2,(.8+r()*1)*u])}trees.sort(function(a,b){return a[1]-b[1]});
  layer(I,H*.3,.7,function(x,L){ridge(I,x,pn,mx(P.land,P.haze,.25),P.land,P.rim,.45);trees.forEach(function(tr){sil(x,oliveShape(tr[0],pn(tr[0])+2.5*u,tr[1],r),rgba(mx(P.land,P.haze,.1)),rgba(P.rim,.5),(sx*W>tr[0]?.9:-.9)*u,-.7*u)});grain(I,L,.035)});
  if(f.sheep)dyn(I,.7,sheep(I,P,pn,W*.45,W*.95,8));
  birds(I,4,mx(P.land,P.haze,.3),H*.12,H*.34,.3);motes(I,14,P.glow,H*.25,H*.95,.8)};
function sheep(I,P,p,x0,x1,n){var r=I.r,u=I.u,s=[];for(var i=0;i<n;i++)s.push([x0+r()*(x1-x0),r()*6.3,.8+r()*.4]);var wool=rgba(mx("#d9d2c0",P.haze,.55)),dark=rgba(P.land);
  return function(x,t){for(var i=0;i<s.length;i++){var q=s[i],px=q[0],py=p(px)+1*u,k=q[2]*u,g=Math.sin(t*.5+q[1])>.6?1.5*k:0;x.fillStyle=dark;x.fillRect(px-3*k,py-2*k,1*k,2*k);x.fillRect(px+2*k,py-2*k,1*k,2*k);
    x.beginPath();x.ellipse(px+4.2*k,py-3.6*k+g,1.6*k,1.1*k,.3,0,7);x.fill();x.fillStyle=wool;x.beginPath();x.ellipse(px,py-4*k,4.2*k,2.4*k,0,0,7);x.fill()}}}

B.sea=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,hz=H*.55,mxp=f.mx!=null?f.mx:.24;
  paintSky(I,P,{hz:.55,bx:mxp,by:P.body==="moon"?.2:.44,br:P.body==="moon"?12:15,body:P.body});starsDyn(I);
  if(P.body==="sun")rays(I,P,mxp*W,.44*H,24,H*1.3,.7,0);
  clouds(I,P,f.storm?6:3,H*.04,H*(f.storm?.42:.3),.05,{a:f.storm?.95:.6,dens:f.storm?1.6:1,shade:f.storm?mx(P.land,P.haze,.5):P.haze,speed:f.storm?3:1});
  var ph=prof(I,hz+1,H*.07,3,3);layer(I,H*.3,.1,function(x){ridge(I,x,ph,mx(P.haze,P.sky[3],.15),mx(P.haze,P.land,.4),P.rim,.3,hz)});
  water(I,P,hz,mxp*W,.3);
  if(f.storm)dyn(I,.4,function(x,t){var c=t%11;if(c<.5){var a=(c<.12?c/.12:1-(c-.12)/.38)*.35;x.fillStyle=rgba(IVORY,a*.35);x.fillRect(-10,-10,W+20,H+20);x.strokeStyle=rgba(IVORY,a*2);x.lineWidth=1.4*u;x.beginPath();var lx=W*.42,ly=0;x.moveTo(lx,ly);for(var k=0;k<6;k++){lx+=(Math.sin(k*7.1+Math.floor(t/11))*14)*u;ly+=hz/6;x.lineTo(lx,ly)}x.stroke()}});
  // a small boat far off with its own lamp
  var fb=boatSprite(I,P,.35);dyn(I,.32,function(x,t){var bx=W*.44+W*.06*Math.sin(t*.01),by=hz+5*u+Math.sin(t*.9)*.6*u;x.drawImage(fb.c,bx-fb.ox,by-fb.oy,fb.w,fb.h);lamp(x,bx+fb.lx,by+fb.ly,t,.5*u)});
  var bt=boatSprite(I,P,1.3),bx=W*(f.bx||.72),by=hz+(f.storm?30:24)*u;
  dyn(I,.65,function(x,t){var bob=Math.sin(t*1.1)*(f.storm?3:1.6)*u,rot=Math.sin(t*.8+.6)*(f.storm?.06:.025);
    // reflection of the boat and its lamp
    x.save();x.translate(bx,by+bob);x.rotate(rot);x.drawImage(bt.c,-bt.ox,-bt.oy,bt.w,bt.h);lamp(x,bt.lx,bt.ly,t,1.4*u);x.restore();
    x.save();x.globalCompositeOperation="lighter";x.translate(bx+bt.lx,by+14*u);x.scale(.25,1.3);glow(x,0,0,34*u,"#ffc97a",.25+.06*Math.sin(t*7));x.restore()});
  var near=prof(I,H*1.02,H*.08,2,3);layer(I,H*.6,1,function(x){var g=x.createLinearGradient(0,H*.85,0,H);g.addColorStop(0,rgba(P.land,0));g.addColorStop(1,rgba(P.land,.55));x.fillStyle=g;x.fillRect(-I.m,H*.8,W+2*I.m,H*.2+I.m)});
  if(f.storm)motes(I,30,"#cfd8ea",H*.1,H,.9,.6);else motes(I,8,P.glow,H*.3,H*.9,.8)};
function lamp(x,lx,ly,t,s){var fl=.85+.15*Math.sin(t*9.3)*Math.sin(t*5.1+1);x.save();x.globalCompositeOperation="lighter";glow(x,lx,ly,22*s*fl,"#ffb05a",.55);glow(x,lx,ly,6*s,"#ffe7b0",.9*fl);x.restore();x.fillStyle="#fff3d0";x.beginPath();x.arc(lx,ly,1.1*s,0,7);x.fill()}
function boatSprite(I,P,sc){var u=I.u*sc,w=90*u,h=80*u,c=canvas(w*I.dpr,h*I.dpr),x=c.getContext("2d"),ox=40*u,oy=62*u,col=rgba(mx(P.land,"#000",.2)),rim=rgba(P.rim,.6);x.scale(I.dpr,I.dpr);x.translate(ox,oy);
  var hull=function(x){x.beginPath();x.moveTo(-34*u,-8*u);x.quadraticCurveTo(-28*u,6*u,-12*u,7*u);x.lineTo(18*u,7*u);x.quadraticCurveTo(32*u,5*u,38*u,-10*u);x.lineTo(31*u,-4*u);x.lineTo(-28*u,-4*u);x.closePath();x.fill();
    x.fillRect(-1.1*u,-56*u,2.2*u,52*u);x.lineWidth=2*u;x.lineCap="round";x.beginPath();x.moveTo(-26*u,-20*u);x.lineTo(22*u,-58*u);x.stroke();
    x.lineWidth=4*u;x.beginPath();x.moveTo(-18*u,-26*u);x.quadraticCurveTo(0,-38*u,16*u,-53*u);x.stroke();
    x.beginPath();x.arc(-22*u,-9.5*u,2.1*u,0,7);x.fill();x.beginPath();x.moveTo(-25.5*u,-4*u);x.quadraticCurveTo(-24*u,-9*u,-19*u,-8*u);x.lineTo(-18*u,-4*u);x.fill();
    x.beginPath();x.arc(10*u,-10.5*u,2*u,0,7);x.fill();x.beginPath();x.moveTo(7*u,-4*u);x.lineTo(8*u,-8.5*u);x.lineTo(12.5*u,-8.5*u);x.lineTo(14*u,-4*u);x.fill()};
  sil(x,hull,col,rim,.8*u,-.8*u);
  x.strokeStyle=rgba(mx(P.land,P.haze,.4),.8);x.lineWidth=.5*u;x.beginPath();x.moveTo(0,-56*u);x.lineTo(36*u,-9*u);x.moveTo(0,-56*u);x.lineTo(-32*u,-7*u);x.stroke();
  // net hanging over the side
  x.strokeStyle=rgba(mx(P.rim,P.land,.45),.7);x.lineWidth=.45*u;x.beginPath();for(var i=0;i<6;i++){x.moveTo(20*u+i*2.4*u,-4*u);x.quadraticCurveTo(24*u+i*2.8*u,4*u,27*u+i*3*u,11*u)}for(i=0;i<4;i++){x.moveTo(20*u,-2*u+i*3.2*u);x.quadraticCurveTo(28*u,0+i*3.4*u,37*u,-1*u+i*3.6*u)}x.stroke();
  return {c:c,w:w,h:h,ox:ox,oy:oy,lx:2.5*u,ly:-30*u}}

B.road=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,sx=.62,hz=.5;
  paintSky(I,P,{hz:hz,bx:sx,by:P.body==="moon"?.2:.44,br:P.body==="moon"?11:17,body:P.body});starsDyn(I);
  if(P.body==="sun")rays(I,P,sx*W,.44*H,30,H*1.5,.85,0);
  clouds(I,P,4,H*.04,H*.3,.05,{a:.85});
  var pf=prof(I,H*.5,H*.1,2.4,4);layer(I,H*.15,.1,function(x){ridge(I,x,pf,mx(P.haze,P.sky[3],.3),mx(P.haze,P.land,.3),P.rim,.4)});
  var pm=prof(I,H*.6,H*.12,2.6,4),vx=W*.68,vy=pm(vx),houses=[],wins=[];for(var i=0;i<14;i++){var hw=(6+r()*7)*u,hh=(5+r()*7)*u,hxp=vx-30*u+r()*60*u;houses.push([hxp,pm(hxp+hw/2)+2*u-r()*5*u,hw,hh,r()<.15]);if(r()<.6)wins.push([hxp+hw*.4,pm(hxp+hw/2)+2*u-hh*.5,r()*6.3])}
  layer(I,H*.3,.3,function(x){ridge(I,x,pm,mx(P.haze,P.land,.45),mx(P.haze,P.land,.65),P.rim,.35);houses.sort(function(a,b){return a[1]-b[1]}).forEach(function(hs){sil(x,houseShape(hs[0],hs[1],hs[2],hs[3],hs[4]),rgba(mx(P.haze,P.land,.6)),rgba(P.rim,.55),.6,-.5)});
    for(var k=0;k<5;k++){var cx2=W*(.1+k*.09+r()*.04);sil(x,cypressShape(cx2,pm(cx2)+2*u,(14+r()*10)*u,4.5*u),rgba(mx(P.haze,P.land,.7)),rgba(P.rim,.35),.6,0)}});
  dyn(I,.3,function(x,t){for(var i=0;i<wins.length;i++){var w=wins[i];x.fillStyle=rgba("#ffcf80",.55+.35*Math.sin(t*.7+w[2]));x.fillRect(w[0],w[1],1.3*u,1.6*u)}});
  fog(I,P,H*.62,3,.4,.6);
  // the road winds from the viewer to the village
  var pts=[];for(i=0;i<=60;i++){var q=i/60,px=vx+(W*.5-vx)*q+Math.sin(q*6.3+.6)*W*.12*q,py=vy+2*u+(H*1.04-vy)*Math.pow(q,1.25),pw=(1.2+46*q*q)*u;pts.push([px,py,pw])}
  var pn=prof(I,H*.76,H*.1,2,3);
  layer(I,H*.4,.75,function(x,L){ridge(I,x,function(xx){return Math.min(pn(xx),H*.76)},mx(P.land,P.haze,.28),P.land,P.rim,.3);
    x.beginPath();pts.forEach(function(p,i){i?x.lineTo(p[0]-p[2],p[1]):x.moveTo(p[0]-p[2],p[1])});for(var k=pts.length-1;k>=0;k--)x.lineTo(pts[k][0]+pts[k][2],pts[k][1]);x.closePath();
    var g=x.createLinearGradient(0,vy,0,H);g.addColorStop(0,rgba(P.rim,.85));g.addColorStop(.35,rgba(mx(P.rim,P.land,.45)));g.addColorStop(1,rgba(mx(P.rim,P.land,.8)));x.fillStyle=g;x.fill();
    x.fillStyle=rgba(mx(P.land,"#000",.2),.6);for(k=8;k<pts.length;k+=2){var p=pts[k];if(r()<.6){x.beginPath();x.ellipse(p[0]+(r()-.5)*p[2]*1.6,p[1],p[2]*.05+.4,p[2]*.02+.3,0,0,7);x.fill()}}
    var ot=oliveShape(W*.9,pn(W*.9)+4*u,1.7*u,r);sil(x,ot,rgba(P.land),rgba(P.rim,.4),-.8*u,-.8*u);var ot2=oliveShape(W*.06,pn(W*.06)+6*u,1.4*u,r);sil(x,ot2,rgba(P.land),rgba(P.rim,.4),.8*u,-.8*u);grain(I,L,.035)});
  // three travellers (Luke 24) walking toward the village
  var q0=26,fig=[[q0,-.9,1],[q0+1,.2,0],[q0+2,1.1,1]];
  dyn(I,.75,function(x,t){fig.forEach(function(F,j){var p=pts[F[0]],h=(11+p[2]/u*.2)*u,px=p[0]+F[1]*h*.45,bob=Math.abs(Math.sin(t*2.2+j*1.3))*.5*u;
    x.save();x.globalAlpha=.35;x.fillStyle=rgba(P.land);x.beginPath();x.ellipse(px,p[1]+h*.5,h*.12,h*.55,0,0,7);x.fill();x.restore();
    sil(x,figureShape(px,p[1]-bob,h,1,F[2]),rgba(mx(P.land,"#000",.3)),rgba(P.rim,.7),0,-.6)})});
  birds(I,5,mx(P.land,P.haze,.2),H*.1,H*.32,.3);motes(I,12,P.glow,H*.25,H*.95,.8)};

B.light=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,lx=f.lx!=null?f.lx:.64,hz=.58;
  paintSky(I,P,{hz:hz,bx:lx,by:.56,br:9,body:f.star?null:"sun"});starsDyn(I);
  if(f.star)dyn(I,0,function(x,t){var sx=W*lx,sy=H*.22,a=.85+.15*Math.sin(t*1.3);glow(x,sx,sy,60*u,P.glow,.35*a);glow(x,sx,sy,14*u,IVORY,.8*a);x.strokeStyle=rgba(IVORY,.55*a);x.lineWidth=.9;x.beginPath();x.moveTo(sx-28*u,sy);x.lineTo(sx+28*u,sy);x.moveTo(sx,sy-34*u);x.lineTo(sx,sy+34*u);x.stroke()});
  rays(I,P,lx*W,f.star?H*.22:H*.56,44,H*1.8,f.star?.5:.95,0);
  clouds(I,P,3,H*.05,H*.3,.05,{a:.5});
  var pf=prof(I,H*.6,H*.1,2,4);layer(I,H*.25,.15,function(x){ridge(I,x,pf,mx(P.haze,P.sky[3],.35),mx(P.haze,P.land,.35),P.rim,.6)});
  fog(I,P,H*.62,3,.25,.6);
  var pm=prof(I,H*.7,H*.1,3,3);layer(I,H*.4,.45,function(x){ridge(I,x,pm,mx(P.haze,P.land,.6),mx(P.haze,P.land,.85),P.rim,.5)});
  grainField(I,P,.8,lx*W,mx(P.land,P.haze,.1),P.rim);
  motes(I,26,P.glow,H*.15,H*.95,.7)};

B.flame=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,fx=W*(f.fx||.72),fyBase;
  paintSky(I,P,{hz:.55,bx:.24,by:.18,br:8,body:f.altar?null:"moon"});starsDyn(I);
  clouds(I,P,2,H*.04,H*.22,.05,{a:.5});
  var pf=prof(I,H*.54,H*.36,1.6,5,true);layer(I,H*.0,.1,function(x){ridge(I,x,pf,mx(P.haze,P.sky[3],.2),mx(P.haze,P.land,.5),P.rim,.35);
    x.save();x.globalCompositeOperation="source-atop";x.translate(fx,H*.6);x.scale(1.8,1);glow(x,0,0,140*u,"#c8602a",.35);x.restore()});
  var pm=prof(I,H*.66,H*.14,2.2,4,true);fyBase=Math.min(pm(fx),H*.62)+2*u;
  var top=f.altar?fyBase-22*u:fyBase-6*u,bush=[];
  if(!f.altar){for(var b=0;b<22;b++){var a=-Math.PI/2+(r()-.5)*2.4,len=(8+r()*20)*u*(1-Math.abs(a+Math.PI/2)*.25);bush.push([(r()-.5)*10*u,a,len,(.8+r()*1.4)*u,(r()-.5)*.8])}}
  layer(I,H*.25,.4,function(x,L){ridge(I,x,pm,mx(P.haze,P.land,.6),P.land,"#ff9a4a",.4);
    x.save();x.globalCompositeOperation="source-atop";x.translate(fx,fyBase);x.scale(1.7,1);glow(x,0,0,110*u,"#e2702c",.55);x.restore();grain(I,L,.04);
    // the fire's glow behind what stands in front of it
    x.save();x.globalCompositeOperation="lighter";glow(x,fx,top-14*u,70*u,"#e06a28",.35);x.restore();
    if(f.altar){// an altar of uncut stones (Exodus 20:25)
      var st=[];for(var k=0;k<4;k++)for(var j=0;j<5-k;j++)st.push([fx-24*u+j*9.6*u+k*4.8*u+(r()-.5)*1.4*u,fyBase-k*6*u,(8.2+r()*1.2)*u,(5.4+r()*.6)*u]);
      st.forEach(function(q){var g=x.createLinearGradient(0,q[1]-q[3],0,q[1]);g.addColorStop(0,"#5a3a2c");g.addColorStop(1,"#1e1418");x.fillStyle=g;x.beginPath();x.roundRect?x.roundRect(q[0],q[1]-q[3],q[2],q[3],1.6*u):x.rect(q[0],q[1]-q[3],q[2],q[3]);x.fill();x.fillStyle="rgba(255,170,90,.4)";x.fillRect(q[0]+1*u,q[1]-q[3],q[2]-2*u,.8*u)})}
    else{// the bush, burning yet not consumed (Exodus 3:2)
      x.strokeStyle="#140b0c";x.lineCap="round";bush.forEach(function(q){var bx=fx+q[0],ex=bx+Math.cos(q[1])*q[2],ey=fyBase+Math.sin(q[1])*q[2];x.lineWidth=q[3];x.beginPath();x.moveTo(bx,fyBase);x.quadraticCurveTo(bx+Math.cos(q[1]+q[4])*q[2]*.5,fyBase+Math.sin(q[1]+q[4])*q[2]*.5,ex,ey);x.stroke();
        x.lineWidth=q[3]*.5;x.beginPath();x.moveTo((bx+ex)/2,(fyBase+ey)/2);x.lineTo(ex+Math.cos(q[1]-.7)*q[2]*.35,ey+Math.sin(q[1]-.7)*q[2]*.35);x.stroke()});
      }});
  var tongues=[],nt=f.altar?9:15;for(var i=0;i<nt;i++){var px=(r()-.5)*(f.altar?32:36)*u,cen=1-Math.abs(px)/(20*u);tongues.push([px,(12+r()*14+cen*18)*u,(3.5+r()*3.5)*u,r()*6.3,3+r()*3,f.altar?0:-(r()*14*u)])}
  tongues.sort(function(a,b){return b[1]-a[1]});
  if(f.altar)smoke(I,fx,top-36*u,.4);
  dyn(I,.4,function(x,t){var fl=.88+.12*Math.sin(t*7.3)*Math.sin(t*3.1);x.save();x.globalCompositeOperation="lighter";glow(x,fx,top-12*u,130*u*fl,"#d8602a",.3);glow(x,fx,top-10*u,40*u,"#ffb25a",.4*fl);
    for(var pass=0;pass<3;pass++){var ks=[1,.7,.42][pass],cols=[["rgba(214,70,30,.55)","rgba(214,70,30,0)"],["rgba(255,150,60,.7)","rgba(255,120,40,0)"],["rgba(255,244,200,.95)","rgba(255,200,110,0)"]][pass];
      for(var i=0;i<tongues.length;i++){var q=tongues[i],h=q[1]*ks*(.82+.22*Math.sin(t*q[4]+q[3])+.06*Math.sin(t*q[4]*2.7)),w=q[2]*ks,bx=fx+q[0],by=top+q[5]*.4,sw=Math.sin(t*q[4]*1.3+q[3])*w*.8,g=x.createLinearGradient(0,by,0,by-h);
        g.addColorStop(0,cols[0]);g.addColorStop(1,cols[1]);
        x.fillStyle=g;x.beginPath();x.moveTo(bx-w,by);x.bezierCurveTo(bx-w*1.1,by-h*.4,bx+sw-w*.3,by-h*.7,bx+sw*1.2,by-h);x.bezierCurveTo(bx+sw+w*.3,by-h*.7,bx+w*1.1,by-h*.4,bx+w,by);x.closePath();x.fill()}}
    x.restore()});
  embers(I,fx,top,f.altar?30:44,.4);
  var pn=prof(I,H*.86,H*.1,2,3);ground(I,P,pn,.8,"#ff9a4a",.2);motes(I,6,"#ffcf8a",H*.3,H*.9,.85)};
function embers(I,fx,fy,n,d){var r=I.r,u=I.u,e=[];for(var i=0;i<n;i++)e.push([(r()-.5)*30*u,r(),.4+r()*.6,r()*6.3]);
  dyn(I,d,function(x,t){x.save();x.globalCompositeOperation="lighter";for(var i=0;i<e.length;i++){var p=e[i],k=((p[1]+t*.09*p[2])%1),ey=fy-k*fy*.95,ex=fx+p[0]*(1+k*2)+Math.sin(t*1.5+p[3]+k*6)*10*u*k,a=(1-k)*(.6+.4*Math.sin(t*6+p[3]));glow(x,ex,ey,4*u,"#ffa04a",a*.6);x.fillStyle=rgba("#ffd48a",a);x.fillRect(ex-.6*u,ey-.6*u,1.2*u,1.2*u)}x.restore()})}
function smoke(I,sx,sy,d){var r=I.r,u=I.u,p=[];for(var i=0;i<14;i++)p.push([r(),r()*6.3]);
  dyn(I,d,function(x,t){for(var i=0;i<p.length;i++){var q=p[i],k=(q[0]+t*.03)%1,yy=sy-k*sy*1.1,xx=sx+Math.sin(k*4+q[1])*12*u+k*30*u;glow(x,xx,yy,(10+k*40)*u,"#8c8a96",(1-k)*.22)}})}

B.scroll=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,ty=H*.56,lx=W*.36,ly=ty+2*u;
  // a lamp-lit room: stone wall, an arched window onto the night, a table with an open scroll
  layer(I,-H*.5,0,function(x,L){var g=x.createLinearGradient(0,-H*.5,0,ty);g.addColorStop(0,"#080c1c");g.addColorStop(1,rgba(mx("#211c30",TINT.scroll,.35)));x.fillStyle=g;x.fillRect(-I.m,-H*.5,W+2*I.m,H*.5+ty);
    x.strokeStyle="rgba(255,220,170,.04)";x.lineWidth=1;var k;for(var y=-H*.5;y<ty;y+=13*u){x.beginPath();x.moveTo(-I.m,y);x.lineTo(W+I.m,y);x.stroke();for(k=(Math.round(y/13/u)%2)*17*u;k<W;k+=34*u){x.beginPath();x.moveTo(k,y);x.lineTo(k,y+13*u);x.stroke()}}
    var wx=W*.56,ww=Math.min(W*.2,74*u),wy=H*.07,wh=H*.36;x.save();x.beginPath();x.moveTo(wx,wy+wh);x.lineTo(wx,wy+ww/2);x.arc(wx+ww/2,wy+ww/2,ww/2,Math.PI,0);x.lineTo(wx+ww,wy+wh);x.closePath();x.clip();
    var Pn=f.dawn?TIMES.dawn:TIMES.night,s=x.createLinearGradient(0,wy,0,wy+wh);s.addColorStop(0,Pn.sky[1]);s.addColorStop(1,Pn.sky[3]);x.fillStyle=s;x.fillRect(wx,wy,ww,wh);
    for(k=0;k<26;k++){x.fillStyle=rgba(IVORY,.3+r()*.6);x.fillRect(wx+r()*ww,wy+r()*wh*.7,.9,.9)}glow(x,wx+ww*.7,wy+ww*.5,ww*.7,"#cdd9f5",.3);x.fillStyle="#f3ecd8";x.beginPath();x.arc(wx+ww*.7,wy+ww*.5,ww*.09,0,7);x.fill();
    x.fillStyle=rgba(mx(Pn.land,Pn.haze,.35));x.beginPath();x.moveTo(wx,wy+wh);for(k=0;k<=12;k++)x.lineTo(wx+ww*k/12,wy+wh*.8-Math.sin(k*1.1+r())*wh*.07);x.lineTo(wx+ww,wy+wh);x.fill();x.restore();
    x.fillStyle="#1d1828";x.fillRect(wx-2*u,wy+wh,ww+4*u,4*u);x.strokeStyle="#1d1828";x.lineWidth=2.6*u;x.beginPath();x.moveTo(wx+ww/2,wy);x.lineTo(wx+ww/2,wy+wh);x.moveTo(wx,wy+wh*.55);x.lineTo(wx+ww,wy+wh*.55);x.stroke();
    x.strokeStyle=rgba(GOLD,.22);x.lineWidth=1;x.beginPath();x.moveTo(wx-3,wy+wh);x.lineTo(wx-3,wy+ww/2);x.arc(wx+ww/2,wy+ww/2,ww/2+3,Math.PI,0);x.lineTo(wx+ww+3,wy+wh);x.stroke();
    // moonlight falling from the window
    x.save();x.globalCompositeOperation="lighter";x.fillStyle="rgba(160,180,230,.05)";x.beginPath();x.moveTo(wx,wy+wh);x.lineTo(wx+ww,wy+wh);x.lineTo(wx+ww*1.9,ty);x.lineTo(wx+ww*.6,ty);x.fill();x.restore();
    var tg=x.createLinearGradient(0,ty,0,H);tg.addColorStop(0,"#3d2c22");tg.addColorStop(.4,"#24190f");tg.addColorStop(1,"#0d0909");x.fillStyle=tg;x.fillRect(-I.m,ty,W+2*I.m,H+I.m-ty);x.fillStyle="rgba(255,210,150,.16)";x.fillRect(-I.m,ty,W+2*I.m,1.2);
    x.strokeStyle="rgba(0,0,0,.22)";for(k=0;k<10;k++){var yy=ty+4*u+k*k*1.2*u;x.beginPath();x.moveTo(-I.m,yy);x.bezierCurveTo(W*.3,yy-2*u,W*.7,yy+2*u,W+I.m,yy);x.stroke()}
    x.save();x.globalCompositeOperation="lighter";x.translate(lx,ty+4*u);x.scale(2.4,.5);glow(x,0,0,90*u,"#e08a3a",.35);x.restore();grain(I,L,.04)});
  // the open scroll in perspective, with columns of writing
  var y0=ty+5*u,y1=H*.82,fl0=W*.47,fr0=W*.93,nl0=W*.42,nr0=W*.985;
  function ex(a,b,q){return a+(b-a)*q}
  layer(I,H*.3,.3,function(x){x.save();x.shadowColor="rgba(0,0,0,.55)";x.shadowBlur=10*u;x.shadowOffsetY=3*u;x.fillStyle="#dccaa2";x.beginPath();x.moveTo(fl0,y0);x.lineTo(fr0,y0);x.lineTo(nr0,y1);x.lineTo(nl0,y1);x.closePath();x.fill();x.restore();
    var g=x.createLinearGradient(fl0,0,nr0,0);g.addColorStop(0,"rgba(255,200,120,.25)");g.addColorStop(.3,"rgba(255,220,160,.05)");g.addColorStop(.8,"rgba(90,60,30,.12)");g.addColorStop(1,"rgba(90,60,30,.35)");x.fillStyle=g;x.beginPath();x.moveTo(fl0,y0);x.lineTo(fr0,y0);x.lineTo(nr0,y1);x.lineTo(nl0,y1);x.closePath();x.fill();
    var g2=x.createLinearGradient(0,y0,0,y1);g2.addColorStop(0,"rgba(80,50,20,.18)");g2.addColorStop(.3,"rgba(80,50,20,0)");x.fillStyle=g2;x.fill();
    [[fl0,nl0,-1],[fr0,nr0,1]].forEach(function(e){var a=e[0]+e[2]*1*u,b=e[1]+e[2]*1.5*u,rw0=4.2*u,rw1=6*u,rg=x.createLinearGradient(a-rw0,0,a+rw0,0);rg.addColorStop(0,"#4e3218");rg.addColorStop(.45,"#c9a46a");rg.addColorStop(1,"#3e2812");x.fillStyle=rg;
      x.beginPath();x.moveTo(a-rw0,y0-3*u);x.lineTo(a+rw0,y0-3*u);x.lineTo(b+rw1,y1+4*u);x.lineTo(b-rw1,y1+4*u);x.closePath();x.fill();
      x.fillStyle=GOLD;x.beginPath();x.ellipse(a,y0-4.5*u,3*u,1.4*u,0,0,7);x.fill();x.beginPath();x.ellipse(b,y1+5.5*u,4.2*u,2*u,0,0,7);x.fill();x.fillStyle="rgba(255,240,200,.5)";x.fillRect(a-1*u,y0-5*u,1.6*u,.8*u)});
    // inkpot and reed pen at the back of the table
    var ix=W*.9,iy=ty+1*u;x.fillStyle="#150f13";x.beginPath();x.ellipse(ix,iy,5*u,1.8*u,0,0,7);x.fill();x.fillRect(ix-4.4*u,iy-7*u,8.8*u,7*u);x.beginPath();x.ellipse(ix,iy-7*u,4*u,1.4*u,0,0,7);x.fill();x.fillStyle="rgba(255,200,140,.25)";x.fillRect(ix-3.6*u,iy-6*u,1.2*u,5*u);
    x.strokeStyle="#cdb98c";x.lineWidth=1.1*u;x.lineCap="round";x.beginPath();x.moveTo(ix+.5*u,iy-8*u);x.lineTo(ix-8*u,iy-30*u);x.stroke()});
  var lines=[],rows=11,cols=3,k,c;for(c=0;c<cols;c++)for(k=0;k<rows;k++){var q=(k+.6)/(rows+.4),yy=ex(y0,y1,q),L0=ex(fl0,nl0,q)+8*u,R0=ex(fr0,nr0,q)-8*u,cw=(R0-L0)/cols,a0=L0+c*cw+2.5*u,a1=a0+cw-5*u,xx=a0,row=[];
    while(xx<a1-2*u){var L2=(3+r()*9)*u*(.8+q*.4);row.push([xx,Math.min(L2,a1-xx)]);xx+=L2+1.6*u}lines.push([yy,row,.8+q*.5])}
  var tot=0;lines.forEach(function(l){tot+=l[1].length});
  dyn(I,.3,function(x,t){var shown=still()?tot*.72:(t*2.2)%(tot+30),n=0;x.strokeStyle="rgba(58,40,32,.72)";x.lineCap="round";
    lines.forEach(function(l){x.lineWidth=.75*u*l[2];x.beginPath();l[1].forEach(function(d){if(n++<shown){x.moveTo(d[0],l[0]);x.lineTo(d[0]+d[1],l[0])}});x.stroke()})});
  // a clay oil lamp with a living flame
  layer(I,H*.3,.3,function(x){var bx=lx,by=ly;x.fillStyle="#6a4428";x.beginPath();x.moveTo(bx-13*u,by-4*u);x.quadraticCurveTo(bx-10*u,by+3*u,bx,by+3*u);x.quadraticCurveTo(bx+12*u,by+3*u,bx+17*u,by-5*u);x.quadraticCurveTo(bx+8*u,by-9*u,bx-13*u,by-4*u);x.fill();
    var hl=x.createLinearGradient(0,by-8*u,0,by+3*u);hl.addColorStop(0,"rgba(255,200,120,.55)");hl.addColorStop(1,"rgba(255,200,120,0)");x.fillStyle=hl;x.fill();x.fillStyle="#2a1a10";x.beginPath();x.ellipse(bx-1*u,by-5.4*u,3*u,1*u,0,0,7);x.fill();
    x.strokeStyle="#4a2e1a";x.lineWidth=1.8*u;x.beginPath();x.arc(bx-14*u,by-1.5*u,3.4*u,Math.PI*.5,Math.PI*1.5);x.stroke()});
  dyn(I,.3,function(x,t){var fx=lx+16*u,fy=ly-6*u,fl=.9+.1*Math.sin(t*8.1)*Math.sin(t*3.7+1),sw=Math.sin(t*5.3)*1.1*u+Math.sin(t*11.7)*.4*u;x.save();x.globalCompositeOperation="lighter";
    glow(x,fx,fy-6*u,180*u*fl,"#e8923c",.24);glow(x,fx,fy-6*u,46*u,"#ffc070",.32*fl);x.restore();
    var h=15*u*fl,g=x.createLinearGradient(0,fy,0,fy-h);g.addColorStop(0,"rgba(120,160,255,.6)");g.addColorStop(.15,"#fff6d8");g.addColorStop(.55,"#ffc15e");g.addColorStop(1,"rgba(255,120,40,0)");x.fillStyle=g;x.beginPath();x.moveTo(fx-2.6*u,fy);x.bezierCurveTo(fx-3.2*u,fy-5*u,fx+sw-1*u,fy-10*u,fx+sw,fy-h);x.bezierCurveTo(fx+sw+1*u,fy-10*u,fx+3.2*u,fy-5*u,fx+2.6*u,fy);x.fill()});
  motes(I,22,"#ffd39a",H*.05,H*.6,.5,.7)};

B.city=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,hz=.56,mxp=f.mx!=null?f.mx:.2;
  paintSky(I,P,{hz:hz,bx:P.body==="moon"?mxp:.7,by:P.body==="moon"?.18:.46,br:P.body==="moon"?11:15,body:P.body});starsDyn(I);
  if(P.body==="sun")rays(I,P,.7*W,.46*H,24,H*1.3,.65,0);
  clouds(I,P,3,H*.03,H*.26,.05,{a:.7});
  var pf=prof(I,H*.54,H*.1,2,4);layer(I,H*.3,.1,function(x){ridge(I,x,pf,mx(P.haze,P.sky[3],.25),mx(P.haze,P.land,.4),P.rim,.4)});
  if(f.smoke)smoke(I,W*.5,H*.36,.15);
  var wallY=H*.64,wins=[],c1=rgba(mx(P.haze,P.land,.62)),c2=rgba(mx(P.haze,P.land,.78)),rim=rgba(P.rim,.5);
  layer(I,H*.2,.3,function(x,L){var pm=prof(I,H*.7,H*.06,2,3);ridge(I,x,pm,mx(P.haze,P.land,.55),mx(P.haze,P.land,.75),null);
    var k,xx;// houses climbing the hill behind the walls
    var hp=prof(I,wallY,H*.16,1.4,2);for(k=0;k<90;k++){xx=r()*W;var hw=(6+r()*10)*u,hh=(5+r()*9)*u,yb=hp(xx)+r()*10*u,dome=r()<.08&&!f.babylon;sil(x,houseShape(xx,yb,hw,hh,dome),r()<.5?c1:c2,rim,.6,-.5);if(r()<.45)wins.push([xx+hw*(.2+r()*.5),yb-hh*(.3+r()*.4),r()*6.3,r()])}
    if(f.babylon){var zx=W*.64,zy=hp(zx)+4*u;for(k=0;k<5;k++){var zw=(70-k*12)*u,zh=9*u;sil(x,function(x){x.fillRect(zx-zw/2,zy-(k+1)*zh,zw,zh+.5)},c2,rim,.8,-.6)}sil(x,function(x){x.fillRect(zx-7*u,zy-58*u,14*u,9*u)},c1,rgba(PALE,.8),0,-1);
      for(k=0;k<6;k++){var px=W*(.08+k*.17+r()*.05);sil(x,palmShape(px,wallY+4*u,(22+r()*10)*u,u,(r()-.5)*8*u),c2,rim,.6,-.5)}}
    else{// the temple on the height, with gold catching the light
      var tx=W*.64,ty=hp(tx)-2*u;sil(x,function(x){x.fillRect(tx-26*u,ty-10*u,52*u,12*u);x.fillRect(tx-14*u,ty-30*u,28*u,22*u);x.fillRect(tx-16*u,ty-31.5*u,32*u,2.5*u)},c2,rim,.8,-.6);
      x.fillStyle=rgba(GOLD,.75);x.fillRect(tx-14*u,ty-31.5*u,28*u,1.4*u);x.fillStyle=rgba(PALE,.35);for(k=0;k<5;k++)x.fillRect(tx-11*u+k*5.4*u,ty-27*u,1.2*u,18*u);x.fillStyle="rgba(255,200,120,.6)";x.fillRect(tx-3*u,ty-18*u,6*u,10*u);wins.push([tx-1*u,ty-16*u,0,2])}
    // walls with towers and crenellations
    var wg=x.createLinearGradient(0,wallY-14*u,0,H);wg.addColorStop(0,rgba(mx(P.haze,P.land,.7)));wg.addColorStop(1,rgba(P.land));
    var towers=[];for(xx=-10;xx<W+20;xx+=(46+r()*34)*u)towers.push(xx);
    sil(x,function(x){x.fillRect(-I.m,wallY,W+2*I.m,H*.3);for(var c=-I.m;c<W+I.m;c+=6*u)x.fillRect(c,wallY-3.4*u,3.4*u,3.6*u);towers.forEach(function(tw){x.fillRect(tw,wallY-14*u,16*u,16*u);for(var c=0;c<4;c++)x.fillRect(tw+c*4.4*u,wallY-17*u,2.6*u,3.4*u)})},wg,rgba(P.rim,.45),0,-.8);
    // the gate
    var gx=W*.5;x.fillStyle=rgba(mx(P.land,"#000",.3));x.beginPath();x.moveTo(gx-7*u,H);x.lineTo(gx-7*u,wallY+8*u);x.arc(gx,wallY+8*u,7*u,Math.PI,0);x.lineTo(gx+7*u,H);x.fill();
    x.strokeStyle="rgba(255,230,190,.05)";for(k=0;k<6;k++){x.beginPath();x.moveTo(-I.m,wallY+4*u+k*5*u);x.lineTo(W+I.m,wallY+4*u+k*5*u);x.stroke()}
    grain(I,L,.035)});
  dyn(I,.3,function(x,t){for(var i=0;i<wins.length;i++){var w=wins[i];if(w[3]>1)continue;var a=(f.smoke?.35:.6)+.35*Math.sin(t*(.3+w[3])+w[2]);x.fillStyle=rgba("#ffcd7e",a);x.fillRect(w[0],w[1],1.4*u,1.8*u);if(w[3]>.8)glow(x,w[0],w[1],5*u,"#ffb060",a*.4)}});
  var pn=prof(I,H*.9,H*.08,2.4,3),tr=[];for(var i=0;i<4;i++)tr.push(W*(.7+r()*.3));
  layer(I,H*.5,.8,function(x,L){ridge(I,x,pn,mx(P.land,P.haze,.2),P.land,P.rim,.3);tr.forEach(function(px,j){j%2?sil(x,cypressShape(px,pn(px)+2*u,(30+r()*16)*u,8*u),rgba(P.land),rgba(P.rim,.35),-.6,-.4):sil(x,oliveShape(px,pn(px)+3*u,1.6*u,r),rgba(P.land),rgba(P.rim,.35),-.6,-.4)});grain(I,L,.035)});
  birds(I,3,mx(P.land,P.haze,.3),H*.1,H*.3,.3);motes(I,8,P.glow,H*.25,H*.9,.8)};

B.desert=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,px=W*.74,hz=.52,night=P.time==="night";
  paintSky(I,P,{hz:hz,bx:night?.74:.3,by:night?.18:.44,br:night?8:16,body:night?null:"sun"});starsDyn(I);
  if(!night)rays(I,P,.3*W,.44*H,24,H*1.3,.7,0);
  clouds(I,P,2,H*.05,H*.25,.05,{a:.4});
  var sand1=mx("#8c5e44",P.haze,.55),sand2=mx("#6a4634",P.land,.45),sand3=mx("#3e2a28",P.land,.55);
  var d1=prof(I,H*.54,H*.06,2.4,2);layer(I,H*.25,.1,function(x){ridge(I,x,d1,mx(sand1,P.sky[3],.35),sand1,P.rim,.5)});
  // pillar of fire by night, of cloud by day (Exodus 13:21)
  if(night)dyn(I,.12,function(x,t){var base=d1(px)+2*u,top=-H*.1,fl=.9+.1*Math.sin(t*2.3);x.save();x.globalCompositeOperation="lighter";glow(x,px,base-H*.2,H*.75,"#e0702c",.3*fl);
    var g=x.createLinearGradient(px-22*u,0,px+22*u,0);g.addColorStop(0,"rgba(255,150,70,0)");g.addColorStop(.5,"rgba(255,215,150,"+(.65*fl)+")");g.addColorStop(1,"rgba(255,150,70,0)");x.fillStyle=g;x.beginPath();x.moveTo(px-10*u,base);
    for(var k=0;k<=10;k++){var yy=base-(base-top)*k/10;x.lineTo(px-(10+k*1.6)*u+Math.sin(t*1.3+k)*3*u,yy)}for(k=10;k>=0;k--){yy=base-(base-top)*k/10;x.lineTo(px+(10+k*1.6)*u+Math.sin(t*1.1+k*1.3)*3*u,yy)}x.fill();x.restore()});
  else smoke(I,px,d1(px),.12);
  var d2=function(xx){return H*.64-Math.sin(xx/W*3.1+1.2)*H*.06-Math.sin(xx/W*7.3)*H*.015};
  layer(I,H*.4,.35,function(x){ridge(I,x,d2,mx(sand2,P.rim,.25),sand2,P.rim,.55);
    // tents of the camp, glowing
    for(var k=0;k<5;k++){var tx=W*(.5+k*.06),ty=d2(tx)+5*u;if(k===2)continue;x.fillStyle=rgba(mx(sand3,"#000",.3));x.beginPath();x.moveTo(tx-7*u,ty);x.lineTo(tx,ty-7*u);x.lineTo(tx+7*u,ty);x.fill();x.fillStyle="rgba(255,190,110,.55)";x.beginPath();x.moveTo(tx-1.4*u,ty);x.lineTo(tx,ty-3*u);x.lineTo(tx+1.4*u,ty);x.fill()}});
  // a caravan crossing the dune crest
  var cav=[];for(var i=0;i<5;i++)cav.push([i*24*u,i===2?0:1,r()*6.3]);
  var cc=rgba(mx(sand3,"#000",.35)),rimc=rgba(P.rim,.6);
  dyn(I,.35,function(x,t){var lead=((W*.85-t*2.2*u)%(W+160*u)+W+160*u)%(W+160*u)-40*u;for(var i=0;i<cav.length;i++){var c=cav[i],cx2=lead+c[0],cy=d2(cx2)+1*u,s=u*.95,ph=t*2.4+c[2];
    if(cx2<-30*u||cx2>W+30*u)continue;sil(x,camelShape(cx2,cy,s,ph,c[1]),cc,rimc,0,-.7)}});
  var d3=function(xx){return H*.84-Math.sin(xx/W*2.2+3.4)*H*.07};
  layer(I,H*.5,.75,function(x,L){ridge(I,x,d3,mx(sand3,P.rim,.18),sand3,P.rim,.4);
    x.strokeStyle=rgba(P.rim,.09);x.lineWidth=.8;for(var k=0;k<12;k++){var off=(k+1)*3*u*(1+k*.2);x.beginPath();for(var xx=-I.m;xx<W+I.m;xx+=5){var yy=d3(xx)+off+Math.sin(xx*.035+k*1.7)*1.8*u;xx===-I.m?x.moveTo(xx,yy):x.lineTo(xx,yy)}x.stroke()}grain(I,L,.035)});
  motes(I,10,night?"#ffc78a":P.glow,H*.3,H*.95,.8)};
function camelShape(cx,cy,s,ph,rider){return function(x){var k;x.lineCap="round";x.lineWidth=1.6*s;x.beginPath();for(k=0;k<4;k++){var lx=cx+(k<2?-6:5)*s+(k%2)*2*s,sw=Math.sin(ph+k*1.6)*2.4*s;x.moveTo(lx,cy-11*s);x.lineTo(lx+sw*.4,cy-5*s);x.lineTo(lx+sw,cy)}x.stroke();
  x.beginPath();x.moveTo(cx-10*s,cy-11*s);x.quadraticCurveTo(cx-9*s,cy-17*s,cx-3*s,cy-19*s);x.quadraticCurveTo(cx+2*s,cy-20*s,cx+6*s,cy-15*s);x.quadraticCurveTo(cx+8*s,cy-13*s,cx+10*s,cy-15*s);x.lineTo(cx+13*s,cy-22*s);
  x.quadraticCurveTo(cx+15*s,cy-25*s,cx+18*s,cy-23*s);x.lineTo(cx+18*s,cy-21.5*s);x.lineTo(cx+15*s,cy-21*s);x.lineTo(cx+12*s,cy-12*s);x.quadraticCurveTo(cx+8*s,cy-9*s,cx+2*s,cy-10*s);x.lineTo(cx-10*s,cy-10*s);x.closePath();x.fill();
  if(rider){x.beginPath();x.moveTo(cx-5*s,cy-19*s);x.lineTo(cx-4*s,cy-27*s);x.lineTo(cx+1*s,cy-27*s);x.lineTo(cx+2*s,cy-19.5*s);x.fill();x.beginPath();x.arc(cx-1.5*s,cy-29.5*s,2.2*s,0,7);x.fill()}
  else{x.beginPath();x.arc(cx+22*s,cy-17*s,1.8*s,0,7);x.fill();x.beginPath();x.moveTo(cx+19.5*s,cy);x.lineTo(cx+20.5*s,cy-15*s);x.lineTo(cx+23.5*s,cy-15*s);x.lineTo(cx+25*s,cy);x.fill();x.lineWidth=.7*s;x.beginPath();x.moveTo(cx+19.5*s,cy-13*s);x.lineTo(cx+17*s,cy-22*s);x.stroke()}}}

B.garden=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,sx=f.sx!=null?f.sx:.3,hz=.54,night=P.time==="night";
  paintSky(I,P,{hz:hz,bx:sx,by:night?.2:.44,br:night?10:15,body:P.body});starsDyn(I);
  if(!night)rays(I,P,sx*W,.44*H,28,H*1.4,.75,0);
  clouds(I,P,3,H*.03,H*.26,.05,{a:.7});
  var green=mx("#1f5a4c",P.land,.35),green2=mx("#174438",P.land,.5);
  var pf=prof(I,H*.54,H*.1,2,4);layer(I,H*.2,.1,function(x){ridge(I,x,pf,mx(P.haze,P.sky[3],.3),mx(P.haze,green,.5),P.rim,.45)});
  fog(I,P,H*.58,3,.2,.7);
  var pm=prof(I,H*.64,H*.1,2.6,3);layer(I,H*.25,.35,function(x){ridge(I,x,pm,mx(P.haze,green,.6),mx(green,P.land,.4),P.rim,.4);
    for(var k=0;k<7;k++){var px=W*(.04+r()*.92);if(f.wheat)continue;r()<.5?sil(x,cypressShape(px,pm(px)+2*u,(10+r()*8)*u,4*u),rgba(mx(green,P.land,.5)),rgba(P.rim,.45),.5,0):sil(x,oliveShape(px,pm(px)+2*u,.75*u,r),rgba(mx(green,P.land,.5)),rgba(P.rim,.45),(sx*W>px?.5:-.5),-.4)}});
  if(f.river){// a river flowing out to water the garden (Genesis 2:10)
    var rv=[];for(var i=0;i<=40;i++){var q=i/40;rv.push([W*.5+Math.sin(q*4.6+.4)*W*.13*q+W*.08*q,H*.635+Math.pow(q,1.3)*H*.37,(1+q*q*34)*u])}
    layer(I,H*.4,.5,function(x){x.beginPath();rv.forEach(function(p,i){i?x.lineTo(p[0]-p[2],p[1]):x.moveTo(p[0]-p[2],p[1])});for(var k=rv.length-1;k>=0;k--)x.lineTo(rv[k][0]+rv[k][2],rv[k][1]);x.closePath();var g=x.createLinearGradient(0,H*.63,0,H);g.addColorStop(0,rgba(P.glow,.85));g.addColorStop(.5,rgba(mx(P.haze,P.glow,.3)));g.addColorStop(1,rgba(mx(P.haze,P.land,.6)));x.fillStyle=g;x.fill()});
    dyn(I,.5,function(x,t){x.fillStyle=rgba(P.glow,.7);for(var i=3;i<rv.length;i++){var p=rv[i],a=.5+.5*Math.sin(t*1.5+i*1.7);x.globalAlpha=a*.7;x.fillRect(p[0]-p[2]*.6+Math.sin(t*.8+i)*p[2]*.3,p[1],p[2]*.5,.8*u)}x.globalAlpha=1})}
  var pn=prof(I,H*.82,H*.1,2,3),tx=W*(f.tx||.72),fruit=[],k;
  // the great tree, painted once into its own canvas so it can be shaded as a whole
  var tree=null;if(!f.wheat){var cr=44*u,tw=cr*2.8,th=cr*2.6,c=canvas(tw*I.dpr,th*I.dpr),x=c.getContext("2d"),ox=tw/2,oy=th-4*u,cy=-64*u;x.scale(I.dpr,I.dpr);x.translate(ox,oy);
    var trunk=rgba(mx(P.land,"#000",.15));x.fillStyle=trunk;x.strokeStyle=trunk;x.beginPath();x.moveTo(-7*u,0);x.bezierCurveTo(-3*u,-14*u,-5*u,-30*u,-14*u,-46*u);x.lineTo(-9*u,-48*u);x.bezierCurveTo(-3*u,-38*u,0,-36*u,2*u,-50*u);x.lineTo(6*u,-50*u);x.bezierCurveTo(5*u,-36*u,10*u,-36*u,17*u,-45*u);x.lineTo(20*u,-42*u);x.bezierCurveTo(10*u,-30*u,5*u,-14*u,8*u,0);x.closePath();x.fill();
    var cols=[mx(green2,P.land,.5),mx(green,P.land,.35),mx("#2c7462",P.land,.4)];for(var layerN=0;layerN<3;layerN++){x.fillStyle=rgba(cols[layerN]);x.beginPath();
      for(k=0;k<260;k++){var a=r()*Math.PI*2,dd=Math.pow(r(),.6),bx=Math.cos(a)*dd*cr*1.3,by=cy+Math.sin(a)*dd*cr*.62-layerN*3*u,rr=(1.6+r()*2.6)*u*(1.2-layerN*.15);if(layerN&&by>cy+cr*.25)continue;x.moveTo(bx+rr,by);x.arc(bx,by,rr,0,7)}x.fill()}
    x.globalCompositeOperation="source-atop";var lg=x.createRadialGradient((sx*W<tx?-1:1)*cr*.8,cy-cr*.6,0,0,cy,cr*1.6);lg.addColorStop(0,rgba(P.rim,.45));lg.addColorStop(.5,rgba(P.rim,.08));lg.addColorStop(1,"rgba(0,0,0,.25)");x.fillStyle=lg;x.fillRect(-tw/2,-th,tw,th+4*u);x.globalCompositeOperation="source-over";
    for(k=0;k<16;k++){var fa=r()*Math.PI*2,fd=Math.sqrt(r())*.9;fruit.push([tx+Math.cos(fa)*fd*cr*1.15,0+cy+Math.sin(fa)*fd*cr*.5,r()*6.3])}
    tree={c:c,w:tw,h:th,ox:ox,oy:oy}}
  layer(I,H*.2,.7,function(x,L){ridge(I,x,pn,mx(green2,P.haze,.15),P.land,P.rim,.35);
    if(f.wheat){for(var k2=0;k2<4;k2++){var shx=W*(.56+k2*.12),shy=pn(shx)+5*u,sc=(1+k2*.12)*u;sil(x,function(x){x.beginPath();x.moveTo(shx-7.5*sc,shy);x.quadraticCurveTo(shx-3*sc,shy-8*sc,shx-2*sc,shy-13*sc);x.lineTo(shx-6.5*sc,shy-20*sc);for(var z=0;z<=8;z++)x.lineTo(shx-6.5*sc+z*1.625*sc,shy-(z%2?20:24.5-Math.abs(z-4)*.6)*sc);x.lineTo(shx+2*sc,shy-13*sc);x.quadraticCurveTo(shx+3*sc,shy-8*sc,shx+7.5*sc,shy);x.closePath();x.fill()},rgba(mx("#7a5a2a",P.land,.45)),rgba(P.rim,.7),-.8,-.8);x.fillStyle=rgba(P.rim,.55);x.fillRect(shx-2.2*sc,shy-12*sc,4.4*sc,1.4*sc)}}
    else{var ty=pn(tx)+3*u;x.drawImage(tree.c,tx-tree.ox,ty-tree.oy,tree.w,tree.h);fruit.forEach(function(q){q[1]+=ty});
      var px2=W*.1;sil(x,palmShape(px2,pn(px2)+4*u,40*u,1.3*u,-8*u),rgba(P.land),rgba(P.rim,.4),.8,-.6)}
    grain(I,L,.035)});
  dyn(I,.7,function(x,t){for(var i=0;i<fruit.length;i++){var q=fruit[i],a=.7+.3*Math.sin(t*1.1+q[2]);glow(x,q[0],q[1],7*u,PALE,a*.5);x.fillStyle=rgba(GOLD,a);x.beginPath();x.arc(q[0],q[1],2*u,0,7);x.fill();x.fillStyle=rgba(IVORY,a*.8);x.fillRect(q[0]-.9*u,q[1]-1.1*u,.7*u,.7*u)}});
  var fl=[];for(var j=0;j<Math.round(W/8);j++){var fxp=r()*W;fl.push([fxp,pn(fxp)+(6+r()*34)*u,(1+r()*1.4)*u,r()<.6?PALE:r()<.5?"#e9a9b8":"#b9c8f0",r()*6.3])}
  dyn(I,.7,function(x,t){x.strokeStyle=rgba(P.land,.9);x.lineWidth=.6*u;x.beginPath();for(var i=0;i<fl.length;i++){var q=fl[i],sw=Math.sin(t*1.2+q[4])*1.2*u;x.moveTo(q[0],q[1]+5*u);x.lineTo(q[0]+sw,q[1])}x.stroke();
    for(i=0;i<fl.length;i++){q=fl[i];sw=Math.sin(t*1.2+q[4])*1.2*u;x.fillStyle=rgba(mx(q[3],P.land,night?.55:.3));x.beginPath();x.arc(q[0]+sw,q[1],q[2],0,7);x.fill()}});
  if(f.wheat)grainField(I,P,.84,sx*W,mx("#3a2c18",P.land,.4),P.rim);
  if(f.sheep)dyn(I,.7,sheep(I,P,pn,W*.3,W*.6,5));
  motes(I,night?26:14,night?"#d8f0a0":P.glow,H*.25,H*.98,.8,night?.9:1)};

B.throne=function(I,P,f){var W=I.W,H=I.H,u=I.u,r=I.r,tx=W*(f.tx||.68),ty=H*.5;
  if(f.palace){// a royal hall: pillars, curtains, a throne lit by lamps
    layer(I,-H*.5,0,function(x,L){var g=x.createLinearGradient(0,-H*.5,0,H);g.addColorStop(0,"#090d22");g.addColorStop(.7,rgba(mx("#241a40",TINT.throne,.4)));g.addColorStop(1,"#0c0a18");x.fillStyle=g;x.fillRect(-I.m,-H*.5,W+2*I.m,H*1.5+I.m);
      glow(x,tx,ty-20*u,W*.5,"#e0b870",.28);
      for(var k=0;k<7;k++){var px=W*(k/6)*1.1-W*.05,pw=16*u,pg=x.createLinearGradient(px-pw/2,0,px+pw/2,0);pg.addColorStop(0,"#140f22");pg.addColorStop(.35,rgba(mx("#4a3c5e","#e0b870",Math.max(0,.5-Math.abs(px-tx)/W))));pg.addColorStop(1,"#0e0a18");x.fillStyle=pg;x.fillRect(px-pw/2,-H*.5,pw,H*1.2);
        x.fillStyle="#1b1428";x.fillRect(px-pw*.7,H*.66-4*u,pw*1.4,6*u);x.fillRect(px-pw*.7,-2*u,pw*1.4,5*u)}
      x.fillStyle="rgba(120,40,60,.35)";for(k=0;k<2;k++){var cx2=k?W+I.m:-I.m,dir=k?-1:1;x.beginPath();x.moveTo(cx2,-H*.5);x.lineTo(cx2+dir*W*.22,-H*.5);x.quadraticCurveTo(cx2+dir*W*.08,H*.3,cx2+dir*W*.14,H*.66);x.lineTo(cx2,H*.66);x.fill()}
      var fg=x.createLinearGradient(0,H*.66,0,H);fg.addColorStop(0,"#2a2034");fg.addColorStop(1,"#0a0812");x.fillStyle=fg;x.fillRect(-I.m,H*.66,W+2*I.m,H*.34+I.m);
      x.strokeStyle="rgba(240,217,150,.07)";for(k=-10;k<10;k++){x.beginPath();x.moveTo(tx+k*14*u,H*.66);x.lineTo(tx+k*60*u,H+I.m);x.stroke()}grain(I,L,.035)});
  }else{
    paintSky(I,P,{hz:.64,bx:tx/W,by:.5,br:6,body:null});starsDyn(I);
    rays(I,P,tx,ty-4*u,48,H*1.8,.8,0);
    // rainbow, with the appearance of an emerald (Revelation 4:3)
    var rb=canvas((W+2*I.m)*I.dpr,(H*1.3)*I.dpr),rx=rb.getContext("2d");rx.scale(I.dpr,I.dpr);rx.translate(I.m,H*.3);
    var bands=["#e6cf8a","#a9d69a","#5fc8a0","#3fb59c","#4f9fb8","#7d8fd0"];bands.forEach(function(c,k){rx.strokeStyle=rgba(c,.075);for(var j=0;j<4;j++){rx.lineWidth=(3+j*3.5)*u;rx.beginPath();rx.arc(tx,ty+8*u,(66+k*6.5)*u,Math.PI*1.02,Math.PI*1.98);rx.stroke()}});
    I.items.push({L:{c:rb,top:-H*.3,h:H*1.3},d:.15,a:function(t){return .8+.2*Math.sin(t*.6)}});
    clouds(I,P,7,H*.46,H*.62,.25,{a:.8,lit:PALE,shade:mx(P.haze,"#3a2862",.3),scale:1.1,dens:1.3,speed:.5})}
  // the throne on its steps
  var steps=5,sc=f.palace?.9:1;
  layer(I,H*.2,.4,function(x){var col=f.palace?"#1a1326":rgba(mx(P.land,P.haze,.3)),rim=rgba(PALE,.65);
    for(var k=0;k<steps;k++){var sw=(76-k*10)*u*sc,sy=H*.66-k*4*u*sc;sil(x,function(x){x.fillRect(tx-sw/2,sy-4*u*sc,sw,4.5*u*sc)},col,rim,0,-.8)}
    var by=H*.66-steps*4*u*sc;sil(x,function(x){x.beginPath();x.moveTo(tx-15*u*sc,by);x.lineTo(tx-15*u*sc,by-40*u*sc);x.quadraticCurveTo(tx-15*u*sc,by-48*u*sc,tx-9*u*sc,by-50*u*sc);x.quadraticCurveTo(tx,by-58*u*sc,tx+9*u*sc,by-50*u*sc);x.quadraticCurveTo(tx+15*u*sc,by-48*u*sc,tx+15*u*sc,by-40*u*sc);x.lineTo(tx+15*u*sc,by);x.closePath();x.fill();
      x.fillRect(tx-20*u*sc,by-20*u*sc,5*u*sc,20*u*sc);x.fillRect(tx+15*u*sc,by-20*u*sc,5*u*sc,20*u*sc);x.fillRect(tx-22*u*sc,by-22*u*sc,9*u*sc,3*u*sc);x.fillRect(tx+13*u*sc,by-22*u*sc,9*u*sc,3*u*sc)},col,rim,0,-1);
    x.strokeStyle=rgba(GOLD,.8);x.lineWidth=.8*u;x.beginPath();x.moveTo(tx-11*u*sc,by-38*u*sc);x.quadraticCurveTo(tx,by-50*u*sc,tx+11*u*sc,by-38*u*sc);x.stroke();x.fillStyle=rgba(GOLD,.9);x.beginPath();x.arc(tx,by-52*u*sc,1.6*u,0,7);x.fill()});
  var seatY=H*.66-steps*4*u*sc-16*u*sc;
  dyn(I,.4,function(x,t){var a=.75+.25*Math.sin(t*.9);x.save();x.globalCompositeOperation="lighter";glow(x,tx,seatY-8*u,70*u,PALE,.4*a);glow(x,tx,seatY-8*u,22*u,IVORY,.55*a);x.restore()});
  // seven lamps of fire (Revelation 4:5) or the lamps of the hall
  var lamps=[];for(var k=0;k<7;k++)lamps.push([tx+(k-3)*(f.palace?30:22)*u,H*(f.palace?.6:.56)-Math.abs(k-3)*3*u,r()*6.3]);
  dyn(I,.45,function(x,t){for(var i=0;i<lamps.length;i++){var l=lamps[i];x.fillStyle=f.palace?"#2a1e30":rgba(mx(P.land,P.haze,.3));x.fillRect(l[0]-.7*u,l[1],1.4*u,f.palace?26*u:10*u);x.fillRect(l[0]-2.5*u,l[1]-.5*u,5*u,1.4*u);
    var h=(6+Math.sin(t*6+l[2])*1.4)*u,sw=Math.sin(t*4.3+l[2])*.8*u;x.save();x.globalCompositeOperation="lighter";glow(x,l[0],l[1]-3*u,14*u,"#ffb060",.5);x.restore();x.fillStyle="rgba(255,214,140,.95)";x.beginPath();x.moveTo(l[0]-1.6*u,l[1]-.6*u);x.quadraticCurveTo(l[0]-1.4*u,l[1]-h*.5,l[0]+sw,l[1]-h);x.quadraticCurveTo(l[0]+1.4*u,l[1]-h*.5,l[0]+1.6*u,l[1]-.6*u);x.fill()}});
  if(!f.palace){// the sea of glass, like crystal (Revelation 4:6)
    var gy=H*.665;layer(I,gy-1,.6,function(x){var g=x.createLinearGradient(0,gy,0,H);g.addColorStop(0,rgba(mx(PALE,P.haze,.5),.9));g.addColorStop(.3,rgba(mx(P.haze,P.land,.4)));g.addColorStop(1,rgba(P.land));x.fillStyle=g;x.fillRect(-I.m,gy,W+2*I.m,H+I.m-gy);
      x.save();x.translate(tx,gy);x.scale(.35,1);glow(x,0,0,H*.4,PALE,.5);x.restore();x.strokeStyle="rgba(240,240,255,.06)";for(var k=1;k<14;k++){x.beginPath();x.moveTo(-I.m,gy+k*k*.32*u);x.lineTo(W+I.m,gy+k*k*.32*u);x.stroke()}
      for(k=-12;k<=12;k++){x.beginPath();x.moveTo(tx+k*8*u,gy);x.lineTo(tx+k*70*u,H+I.m);x.stroke()}});
    dyn(I,.6,function(x,t){x.save();x.globalCompositeOperation="lighter";for(var i=0;i<lamps.length;i++){var l=lamps[i],a=.18+.08*Math.sin(t*2+l[2]);x.save();x.translate(l[0],gy+(gy-l[1])*.6+6*u);x.scale(.25,1);glow(x,0,0,16*u,"#ffb060",a);x.restore()}
      var sh=(t*.06)%1;var g=x.createLinearGradient(W*(sh*1.6-.4),0,W*(sh*1.6-.2),0);g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(.5,"rgba(255,250,230,.07)");g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,gy,W,H-gy);x.restore()})}
  motes(I,24,PALE,H*.05,H*.9,.5,.8)};

/* Which scene variant each book gets. Unknown books get a seeded time of day. */
var FLAVOR={
  "Matthew":{t:"dawn",lake:1},"Deuteronomy":{t:"dusk",lake:1,sx:.8},"Amos":{t:"night",sheep:1},"Obadiah":{t:"dusk",crag:1},"Micah":{t:"dawn",sheep:1},"Habakkuk":{t:"night",tower:1},
  "Mark":{t:"night"},"Job":{t:"dawn",storm:1,mx:.3},"Jonah":{t:"night",storm:1,mx:.78,bx:.46},
  "Luke":{t:"dusk"},"Judges":{t:"night"},"Proverbs":{t:"dawn"},
  "John":{t:"dawn"},"1 John":{t:"night",star:1,lx:.7},"2 John":{t:"night",star:1,lx:.55},"3 John":{t:"night",star:1,lx:.8},"Ecclesiastes":{t:"gold",lx:.5},"Zechariah":{t:"dawn",lx:.78},
  "Acts":{t:"night"},"1 Peter":{t:"night",fx:.62},"2 Peter":{t:"night",fx:.8},"Jude":{t:"night",fx:.74},"Leviticus":{t:"night",altar:1},"Zephaniah":{t:"dusk",altar:1},"Malachi":{t:"dawn",altar:1,fx:.76},
  "Joshua":{t:"dusk"},"1 Kings":{t:"gold"},"2 Kings":{t:"dusk"},"1 Chronicles":{t:"dawn"},"2 Chronicles":{t:"gold"},"Ezra":{t:"dawn"},"Nehemiah":{t:"dusk"},"Jeremiah":{t:"night",smoke:1},"Lamentations":{t:"night",smoke:1,mx:.82},
  "Daniel":{t:"night",babylon:1,mx:.3},"Nahum":{t:"dusk",babylon:1},"Haggai":{t:"dawn"},
  "Exodus":{t:"night"},"Numbers":{t:"dusk"},"Joel":{t:"dawn"},
  "Genesis":{t:"dawn",river:1},"James":{t:"gold",tx:.8},"Ruth":{t:"gold",wheat:1},"Psalms":{t:"dawn",river:1,sheep:1,tx:.84,sx:.6},"Song of Solomon":{t:"dusk",tx:.66},"Hosea":{t:"night"},
  "Hebrews":{t:"night"},"Revelation":{t:"night",tx:.66},"1 Samuel":{palace:1},"2 Samuel":{palace:1,tx:.6},"Esther":{palace:1,tx:.74},"Isaiah":{t:"night",tx:.72},"Ezekiel":{t:"night",tx:.62},
  "Mountain":{t:"dawn"}
};
var DEFAULT_T={mountain:"dawn",sea:"night",road:"dusk",light:"dawn",flame:"night",scroll:"night",city:"dusk",desert:"night",garden:"dawn",throne:"night"};

/* ---------- engine ---------- */
var cur=null,running=false,lastMs=0,lastAct=0,stats={frames:0,ms:0,builds:0,buildMs:0};
function build(I){release(I);made=I.cans=[];var t0=performance.now(),rc=I.cv.getBoundingClientRect(),dpr=Math.min(DPR_CAP,window.devicePixelRatio||1);
  I.W=Math.max(1,rc.width);I.H=Math.max(1,rc.height);I.dpr=dpr;I.u=I.H/230;I.m=10;I.items=[];I.stars=[];I.r=rng(I.seed);
  I.cv.width=Math.round(I.W*dpr);I.cv.height=Math.round(I.H*dpr);I.cx=I.cv.getContext("2d");
  var f=FLAVOR[I.book]||{},m=B[I.motif]?I.motif:"scroll",times=["dawn","dusk","night","gold"],tm=f.t||(I.book?times[I.seed%4]:DEFAULT_T[m]);
  if(!I.book&&m==="throne"&&!f.palace)tm="night";
  var P=palette(tm,m);try{B[m](I,P,f)}catch(e){console.error(e);I.items=[]}
  made=null;stats.builds++;stats.buildMs+=performance.now()-t0}
function frame(I,t){var x=I.cx;x.setTransform(I.dpr,0,0,I.dpr,0,0);x.globalAlpha=1;x.globalCompositeOperation="source-over";
  if(!I.items.length){x.fillStyle="#0f1f3d";x.fillRect(0,0,I.W,I.H);return}
  var sc=still()?0:Math.max(0,Math.min(I.H,I.top0-I.cv.getBoundingClientRect().top)),drift=still()?0:Math.sin(t*.09);
  for(var i=0;i<I.items.length;i++){var it=I.items[i],oy=Math.round(sc*(1-it.d)*.42*I.dpr)/I.dpr,ox=Math.round(drift*it.d*4*I.dpr)/I.dpr;
    if(it.L){x.globalAlpha=it.a?it.a(t):1;x.drawImage(it.L.c,-I.m+ox,it.L.top+oy,I.W+2*I.m,it.L.h);x.globalAlpha=1}
    else{x.save();x.translate(ox,oy);it.f(x,t,I);x.restore()}}}
function tick(ms){var I=cur;if(!I||!I.cv.isConnected){running=false;if(I&&!I.cv.isConnected)detach(I);return}
  if(!I.vis||document.hidden||still()){running=false;return}
  var fps=(ms-lastAct>IDLE_MS)?IDLE_FPS:FPS;
  if(ms-lastMs>=1000/fps-3){lastMs=ms;var t0=performance.now();frame(I,ms/1000);stats.frames++;stats.ms+=performance.now()-t0}
  // Sleep between frames instead of waking 60 times a second, to save battery.
  var wait=lastMs+1000/fps-performance.now()-6;
  if(wait>8)setTimeout(function(){requestAnimationFrame(tick)},wait);else requestAnimationFrame(tick)}
function kick(){if(!running&&cur&&cur.vis&&!document.hidden&&!still()){running=true;requestAnimationFrame(tick)}}
function detach(I){if(I.io)I.io.disconnect();release(I);I.items=[];if(cur===I)cur=null}
function poke(){lastAct=performance.now();if(cur&&still())return;kick()}
function stillFrame(){if(cur&&cur.cv.isConnected)frame(cur,12)}
var rz=null;
window.addEventListener("resize",function(){clearTimeout(rz);rz=setTimeout(function(){if(!cur||!cur.cv.isConnected)return;var rc=cur.cv.getBoundingClientRect();if(Math.abs(rc.width-cur.W)<1&&Math.abs(rc.height-cur.H)<1)return;build(cur);cur.top0=rc.top+((document.getElementById("app")||{}).scrollTop||0);frame(cur,performance.now()/1000)},150)});
document.addEventListener("visibilitychange",function(){if(!document.hidden){poke()}});
["touchstart","scroll","keydown","pointerdown"].forEach(function(e){document.addEventListener(e,poke,{passive:true,capture:true})});
if(RM&&RM.addEventListener)RM.addEventListener("change",function(){if(still())stillFrame();else kick()});

return {
  attach:function(canvas,motif,opt){if(cur)detach(cur);if(typeof opt==="number")opt={bookNo:opt};opt=opt||{};
    var I={cv:canvas,motif:motif||"scroll",book:opt.book||"",vis:true};I.seed=hash((opt.book||motif||"x")+"|"+(opt.bookNo||0))+1;cur=I;
    build(I);var main=document.getElementById("app");I.top0=canvas.getBoundingClientRect().top+(main&&main.contains(canvas)?main.scrollTop:0);
    frame(I,still()?12:performance.now()/1000);
    if("IntersectionObserver" in window){I.io=new IntersectionObserver(function(es){I.vis=es[es.length-1].isIntersecting;if(I.vis)kick()});I.io.observe(canvas)}
    lastAct=performance.now();kick();return I},
  stats:function(){return {frames:stats.frames,avgMs:stats.frames?stats.ms/stats.frames:0,builds:stats.builds,avgBuildMs:stats.builds?stats.buildMs/stats.builds:0,running:running}},
  motifs:Object.keys(B),flavors:FLAVOR
};
})();
