/* Small illustrated assets: inline SVG ornaments in the app's gold, a progress ring and
   empty-state art. Everything uses currentColor, so CSS decides the colour.
   Art.ornament(name) -> SVG string. Names: fleuron, divider, chapter, cross, dove, lamp,
   star, book, flourish, quote.  Art.ring(pct) -> SVG string.  Art.empty(icon,title,text) -> element.
   On load it also publishes each ornament as a CSS mask (var(--orn-<name>)) so stylesheets
   can draw them with -webkit-mask without repeating the artwork. */
window.Art=(function(){
"use strict";
var S={
  // a hedera leaf between scrolling tendrils, for section breaks
  fleuron:'<svg viewBox="0 0 120 24"><g fill="none" stroke="currentColor" stroke-linecap="round"><path d="M4 12h30" stroke-opacity=".45" stroke-width=".9"/><path d="M86 12h30" stroke-opacity=".45" stroke-width=".9"/><path d="M48 12c-4-6-12-6-13 0 0 4 5 5 7 2" stroke-width="1.2"/><path d="M72 12c4-6 12-6 13 0 0 4-5 5-7 2" stroke-width="1.2"/><path d="M48 12c2 3 5 4 8 3M72 12c-2 3-5 4-8 3" stroke-width="1.1"/></g><path fill="currentColor" d="M60 3.5c-2.6 2.8-6.6 4.6-6.6 8.4 0 2.9 2.4 4.8 5 4.8.6 0 1-.1 1.3-.3-.2 1.6-.9 3-2.1 4.1h4.8c-1.2-1.1-1.9-2.5-2.1-4.1.3.2.7.3 1.3.3 2.6 0 5-1.9 5-4.8 0-3.8-4-5.6-6.6-8.4z"/><circle fill="currentColor" cx="34" cy="12" r="1.3"/><circle fill="currentColor" cx="86" cy="12" r="1.3"/></svg>',
  // a quiet rule with a diamond, for lists and cards
  divider:'<svg viewBox="0 0 120 12"><path d="M6 6h46M68 6h46" stroke="currentColor" stroke-opacity=".5" stroke-width=".9" fill="none" stroke-linecap="round"/><path fill="currentColor" d="M60 1.5 64.5 6 60 10.5 55.5 6z"/><circle fill="currentColor" cx="50" cy="6" r="1.1"/><circle fill="currentColor" cx="70" cy="6" r="1.1"/></svg>',
  // a chapter-start ornament: a cross within a ring of four petals
  chapter:'<svg viewBox="0 0 48 48"><g fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="24" cy="24" r="15" stroke-opacity=".55"/><path d="M24 4c3 5 3 9 0 13-3-4-3-8 0-13zM24 44c3-5 3-9 0-13-3 4-3 8 0 13zM4 24c5-3 9-3 13 0-4 3-8 3-13 0zM44 24c-5-3-9-3-13 0 4 3 8 3 13 0z"/></g><path fill="currentColor" d="M22.6 16h2.8v6.6H32v2.8h-6.6V34h-2.8v-8.6H16v-2.8h6.6z"/></svg>',
  // a budded cross
  cross:'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M10.7 4.2h2.6v4.6h4.4v2.6h-4.4v9.4h-2.6v-9.4H6.3V8.8h4.4z"/><circle fill="currentColor" cx="12" cy="3" r="1.6"/><circle fill="currentColor" cx="5.1" cy="10.1" r="1.6"/><circle fill="currentColor" cx="18.9" cy="10.1" r="1.6"/><circle fill="currentColor" cx="12" cy="21.6" r="1.6"/></svg>',
  // a dove with an olive leaf (Genesis 8:11)
  dove:'<svg viewBox="0 0 64 48"><path fill="currentColor" d="M9 27c1-3.6 3.6-5.4 6.4-5.2 4.8.3 9.2 1.8 14 1.4 5.8-.5 11.6-3 17.6-2.6 2.6.2 5.4 1 7.6 2.6l-6.8.8c3 1.2 5.2 3 6.6 5.4-3.4-.8-6.6-1-9.6-.4-4.4 4.6-10.6 7.4-17.4 7.2-6.2-.2-12-3.4-14.6-7.4-1.4.8-2.8.4-3.8-1.8z"/><path fill="currentColor" d="M24 24.2c1.4-8 6.4-15.4 14.4-19.6 4.4-2.3 9.4-3.2 14.4-2.6-6 2.6-10.4 7-13 12.4-1.6 3.4-2.4 7-2.6 10.4-4.4.4-8.8.2-13.2-.6z" opacity=".9"/><path fill="currentColor" d="M9.2 25.4 4 27.2l5.4.9z"/><circle fill="var(--dove-eye,#0f1f3d)" cx="13.4" cy="24.4" r=".9"/><path d="M6 28.4c-2 2.4-2.6 5-1.8 7.6" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/><path fill="currentColor" d="M4.4 33.4c-2.4-.2-3.6 1.2-3.4 3 2 .2 3.2-1 3.4-3zM5.6 30.6c1.6-1.6 3.4-1.4 4.2 0-1.4 1.4-3 1.4-4.2 0z"/></svg>',
  // a clay oil lamp with its flame (Psalm 119:105)
  lamp:'<svg viewBox="0 0 64 40"><path fill="currentColor" d="M8 26c4 6.6 13.6 9 23 8.4 8-.5 14.8-3.4 19.6-8l7.2-3.8c-2.8-1.2-6-1.4-9.2-.6C40.4 18.2 30 17 20 18.4 15 19.1 10.6 21.6 8 26z"/><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M9.4 24.6c-4.4-1.2-6.8 1.8-5.4 4.6 1 2 3.2 2.4 5.4 1.4"/><ellipse fill="var(--lamp-hole,#0f1f3d)" cx="28" cy="21.6" rx="5" ry="1.4"/><path fill="currentColor" d="M56.2 20.4c-3.6-2.6-3.8-7.6-.4-11.6.6-2.4.4-4.8-.8-7 4.6 2.8 7.4 7.6 6.6 12.4-.4 3.2-2.4 5.4-5.4 6.2z" opacity=".95"/><path fill="none" stroke="currentColor" stroke-opacity=".4" stroke-linecap="round" d="M27 38h10"/></svg>',
  // an eight-pointed star
  star:'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1.5 13.6 8 19.4 4.6 16 10.4 22.5 12 16 13.6 19.4 19.4 13.6 16 12 22.5 10.4 16 4.6 19.4 8 13.6 1.5 12 8 10.4 4.6 4.6 10.4 8z"/></svg>',
  // an open book
  book:'<svg viewBox="0 0 48 32"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M24 6.5C19 3 10.5 2.4 3 4.2v23c7.5-1.8 16-1.2 21 2.3 5-3.5 13.5-4.1 21-2.3v-23C37.5 2.4 29 3 24 6.5zM24 6.5v23"/><path fill="none" stroke="currentColor" stroke-opacity=".5" stroke-linecap="round" d="M7.5 10c4-.7 8.4-.4 12 1M7.5 14.4c4-.7 8.4-.4 12 1M7.5 18.8c4-.7 8.4-.4 12 1M28.5 11c3.6-1.4 8-1.7 12-1M28.5 15.4c3.6-1.4 8-1.7 12-1M28.5 19.8c3.6-1.4 8-1.7 12-1"/></svg>',
  // a calligraphic flourish, for headings
  flourish:'<svg viewBox="0 0 120 16"><path fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" d="M8 9c12 0 18-6 30-6 10 0 14 6 22 6s12-6 22-6c12 0 18 6 30 6"/><path fill="currentColor" d="M60 5.4 62.4 8 60 10.6 57.6 8z"/><circle fill="currentColor" cx="8" cy="9" r="1.2"/><circle fill="currentColor" cx="112" cy="9" r="1.2"/></svg>',
  // an ornamented opening quotation mark
  quote:'<svg viewBox="0 0 32 24"><path fill="currentColor" d="M3 22c-1.6-7.4 1-15.6 9-19.4l1.2 2C9 7.2 7.4 10.8 8 14c3.4-.6 6 1.6 6 4.4 0 2.6-2.2 4.4-5 4.4-2.6 0-4.8-.2-6-.8zM19 22c-1.6-7.4 1-15.6 9-19.4l1.2 2C25 7.2 23.4 10.8 24 14c3.4-.6 6 1.6 6 4.4 0 2.6-2.2 4.4-5 4.4-2.6 0-4.8-.2-6-.8z"/></svg>'
};
function ornament(name){var s=S[name]||S.fleuron;return s.replace("<svg ",'<svg class="orn orn-'+(S[name]?name:"fleuron")+'" aria-hidden="true" focusable="false" ')}
function ring(pct,label){pct=Math.max(0,Math.min(100,Number(pct)||0));var r=42,c=2*Math.PI*r,on=c*pct/100,id="rg"+Math.random().toString(36).slice(2,7);
  // a minimum visible sliver once anything is read
  if(pct>0&&on<4)on=4;
  return '<svg class="ring-svg" viewBox="0 0 100 100" role="img" aria-label="'+(label||(pct.toFixed(1)+" percent"))+'"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--pale)"/><stop offset="1" stop-color="var(--gold)"/></linearGradient></defs>'+
    '<circle cx="50" cy="50" r="'+r+'" fill="none" stroke="var(--deep)" stroke-width="9"/><circle cx="50" cy="50" r="'+r+'" fill="none" stroke="var(--line)" stroke-width="1" opacity=".9"/>'+
    '<circle class="ring-arc" cx="50" cy="50" r="'+r+'" fill="none" stroke="url(#'+id+')" stroke-width="7" stroke-linecap="round" stroke-dasharray="'+on.toFixed(2)+" "+c.toFixed(2)+'" transform="rotate(-90 50 50)"/>'+'</svg>'}
function empty(icon,title,text){var d=document.createElement("div");d.className="empty";d.innerHTML='<div class="empty-art">'+ornament(icon||"lamp")+'</div>';
  if(title){var h=document.createElement("div");h.className="empty-title";h.textContent=title;d.appendChild(h)}
  if(text){var p=document.createElement("p");p.className="empty-text";p.textContent=text;d.appendChild(p)}return d}
// publish masks for CSS: black fill/stroke so the mask is opaque where the art is
(function(){var root=document.documentElement;Object.keys(S).forEach(function(k){var svg=S[k].replace("<svg ",'<svg xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g,"#000").replace(/var\(--[a-z-]+,(#[0-9a-f]+)\)/g,"transparent");
  root.style.setProperty("--orn-"+k,'url("data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'")')})})();
return {ornament:ornament,ring:ring,empty:empty,names:Object.keys(S)};
})();
