/* Página del armador: piel, entrada con motion y volver. */
(function(){
'use strict';
var d=document.documentElement,G=window.gsap,IMP=window.IMPRENTAS;
var quieto=d.classList.contains('quieto');
function $(s){return document.querySelector(s)}
function $$(s){return Array.prototype.slice.call(document.querySelectorAll(s))}
var id=d.getAttribute('data-i');if(!IMP[id])id='grafic';
var c=IMP[id];d.setAttribute('data-i',id);
$$('[data-imp-nombre]').forEach(function(e){e.textContent=c.nombre});
$$('[data-imp-logo]').forEach(function(e){e.src=c.logo});
document.title='Armá tu lienzo DTF | '+c.nombre;
var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',c.color);
if(window.DTF)window.DTF.refreshColors();

/* entrada */
var veil=$('#veil'),venia=d.classList.contains('entra');
try{sessionStorage.removeItem('dtf_trans')}catch(e){}
function fin(){d.classList.remove('entra');if(veil)veil.style.display='';
  $$('.ar-top,.lib,.insp,.stage-wrap,.bar,.tabs-m').forEach(function(e){e.style.opacity='';e.style.transform=''});
  if(window.DTF)window.DTF.fit()}
if(!G||quieto){fin()}
else{
  var tl=G.timeline({onComplete:fin});
  G.set('.ar-top',{yPercent:-100,opacity:0});
  G.set('.lib',{x:-34,opacity:0});G.set('.insp',{x:34,opacity:0});
  G.set('.stage-wrap',{opacity:0,y:24});G.set('.bar',{y:40,opacity:0});G.set('.tabs-m',{opacity:0});
  var t0=0;
  if(venia){
    tl.fromTo('.veil-t',{opacity:0,y:18},{opacity:1,y:0,duration:.35,ease:'power3.out'},0);
    tl.to('.veil-t',{opacity:0,y:-14,duration:.25,ease:'power2.in'},.5);
    tl.fromTo(veil,{clipPath:'inset(0% 0% 0% 0%)'},{clipPath:'inset(0% 0% 100% 0%)',duration:.8,ease:'power3.inOut'},.55);
    t0=.75;
  }
  tl.to('.ar-top',{yPercent:0,opacity:1,duration:.6,ease:'power3.out'},t0);
  tl.to('.stage-wrap',{opacity:1,y:0,duration:.7,ease:'power3.out'},t0+.08);
  tl.to('.lib',{x:0,opacity:1,duration:.7,ease:'power3.out'},t0+.14);
  tl.to('.insp',{x:0,opacity:1,duration:.7,ease:'power3.out'},t0+.2);
  tl.to('.tabs-m',{opacity:1,duration:.4},t0+.2);
  tl.to('.bar',{y:0,opacity:1,duration:.6,ease:'power3.out'},t0+.26);
  setTimeout(function(){if(d.classList.contains('entra'))fin()},3500);
}

/* volver */
$('#arBack').addEventListener('click',function(e){
  if(e.metaKey||e.ctrlKey||e.shiftKey)return;
  e.preventDefault();
  if(!G||quieto){location.href='index.html';return}
  var f=document.createElement('div');f.style.cssText='position:fixed;inset:0;z-index:300;background:#000;opacity:0';
  document.body.appendChild(f);
  G.to(f,{opacity:1,duration:.3,ease:'power2.in',onComplete:function(){location.href='index.html'}});
});
window.addEventListener('pageshow',function(e){if(e.persisted){$$('body>div[style*="z-index:300"]').forEach(function(x){x.remove()})}});
})();
