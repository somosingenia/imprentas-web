/* Sitio: piel por imprenta, portada, animaciones con scroll (GSAP + ScrollTrigger + Lenis). */
(function(){
'use strict';
var d=document.documentElement, quieto=d.classList.contains('quieto');
var G=window.gsap, ST=window.ScrollTrigger, IMP=window.IMPRENTAS;
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
if(G&&ST&&!quieto){d.classList.add('js-ok');G.registerPlugin(ST)}

/* ---------- scroll suave ---------- */
var lenis=null;
if(window.Lenis&&!quieto){
  lenis=new window.Lenis({lerp:.1,smoothWheel:true});
  window.__lenis=lenis;
  if(G&&ST){lenis.on('scroll',ST.update);G.ticker.add(function(t){lenis.raf(t*1000)});G.ticker.lagSmoothing(0)}
  else{(function raf(t){lenis.raf(t);requestAnimationFrame(raf)})(0)}
}

/* ---------- piel ---------- */
function aplicar(id){
  var c=IMP[id];if(!c)return;
  d.setAttribute('data-i',id);
  $$('[data-imp-nombre]').forEach(function(e){e.textContent=c.nombre});
  $$('[data-imp-logo]').forEach(function(e){e.src=c.logo});
  $$('[data-imp-lema]').forEach(function(e){e.textContent=c.lema});
  var w=$('#ftWsp');if(w)w.href='https://wa.me/'+c.wsp+'?text='+encodeURIComponent('Hola '+c.corto+'! Quiero consultar por DTF.');
  document.title='Armá tu propio DTF | '+c.nombre;
  var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',c.color);
  if(window.DTF)window.DTF.refreshColors();
}
var iniciado=false;
function elegir(id){
  aplicar(id);lsSet('dtf_imprenta',id);try{sessionStorage.setItem('dtf_imprenta',id)}catch(e){}
  d.setAttribute('data-elegida','1');
  if(lenis){lenis.scrollTo(0,{immediate:true});lenis.start()}else window.scrollTo(0,0);
  iniciar();
  setTimeout(function(){if(ST)ST.refresh();if(window.DTF)window.DTF.fit()},800);
}
$$('[data-pick]').forEach(function(b){b.addEventListener('click',function(){elegir(b.dataset.pick)})});
$$('.pt-card').forEach(function(b){
  var h=b.classList.contains('g')?'g':'t';
  b.addEventListener('mouseenter',function(){$('#portada').dataset.hover=h});
  b.addEventListener('focus',function(){$('#portada').dataset.hover=h});
  b.addEventListener('mouseleave',function(){$('#portada').dataset.hover=''});
});
$$('[data-cambiar]').forEach(function(b){b.addEventListener('click',function(){
  try{localStorage.removeItem('dtf_imprenta')}catch(e){}
  location.href='index.html?elegir=1';
})});
window.addEventListener('pageshow',function(){try{history.scrollRestoration='manual'}catch(e){}});
window.addEventListener('load',function(){if(!location.hash){window.scrollTo(0,0);if(lenis)lenis.scrollTo(0,{immediate:true})}});
$('#yr').textContent=new Date().getFullYear();

/* ---------- ir al armador: el botón crece hasta llenar la pantalla ---------- */
function irAArmar(a){
  var url='armar.html';
  if(quieto||!G){location.href=url;return}
  try{sessionStorage.setItem('dtf_trans','1')}catch(e){}
  if(lenis)lenis.stop();
  var r=a.getBoundingClientRect(),rad=getComputedStyle(a).borderRadius;
  var f=document.createElement('div');f.className='grow';
  f.innerHTML='<img class="grow-t" alt="" src="'+(IMP[d.getAttribute('data-i')]||IMP.grafic).logo+'">';
  f.style.cssText='left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px;border-radius:'+(parseFloat(rad)>0?rad:'999px');
  document.body.appendChild(f);
  var t=G.timeline({onComplete:function(){location.href=url}});
  t.to(f,{left:0,top:0,width:window.innerWidth,height:window.innerHeight,duration:.85,ease:'power3.inOut'},0);
  t.to(f,{borderRadius:0,duration:.5,ease:'power2.out'},0);
  t.fromTo(f.firstChild,{opacity:0,scale:.8},{opacity:1,scale:1,duration:.4,ease:'power3.out'},.4);
}
$$('[data-armar]').forEach(function(a){
  a.addEventListener('click',function(e){
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;
    e.preventDefault();irAArmar(a);
  });
});
window.addEventListener('pageshow',function(e){
  if(e.persisted){$$('.grow').forEach(function(x){x.remove()});if(lenis)lenis.start()}
});

/* ---------- navegación ---------- */
$$('[data-go]').forEach(function(a){
  a.addEventListener('click',function(e){
    var h=a.getAttribute('href');if(!h||h.charAt(0)!=='#')return;
    var t=$(h);if(!t)return;e.preventDefault();
    if(lenis)lenis.scrollTo(t,{offset:h==='#inicio'?0:-60,duration:1.3});
    else t.scrollIntoView({behavior:quieto?'auto':'smooth'});
  });
});
var hdr=$('#hdr');
function onScroll(){hdr.classList.toggle('sc',(window.scrollY||0)>30)}
window.addEventListener('scroll',onScroll,{passive:true});onScroll();

/* ---------- animaciones ---------- */
function posicionesEscena(){
  var xs=[5,21,37],ys=[15,39,63],xe=[62,74,86],ye=[18,44,70],rot=[-6,5,-3,4,-5,6,-2,3,-4];
  return {ini:function(k){return {left:xs[k%3]+'%',top:ys[Math.floor(k/3)]+'%',width:'14%'}},
          fin:function(k){return {left:xe[k%3]+'%',top:ye[Math.floor(k/3)]+'%',width:'10.5%',rot:rot[k]}}};
}
function escenaEstatica(){
  var P=posicionesEscena();
  $$('.sc-it').forEach(function(im,k){var f=P.fin(k);im.style.left=f.left;im.style.top=f.top;im.style.width=f.width;im.style.transform='rotate('+f.rot+'deg)'});
  var ok=$('.sc-ok');if(ok)ok.style.opacity=1;
  $$('.ph').forEach(function(p){p.classList.add('on')});
}
function iniciar(){
  if(iniciado)return;iniciado=true;
  if(!G||!ST||quieto){
    escenaEstatica();
    $$('[data-n]').forEach(function(e){e.textContent=e.dataset.n});
    return;
  }
  /* título del inicio */
  G.fromTo('.hl-i',{yPercent:112,visibility:'visible'},{yPercent:0,duration:1.1,ease:'power4.out',stagger:.14,delay:.35});
  /* entradas */
  ST.batch('[data-r]',{start:'top 90%',once:true,onEnter:function(els){
    G.to(els,{opacity:1,y:0,duration:.9,ease:'power3.out',stagger:.1,overwrite:true,delay:.15,onComplete:function(){els.forEach(function(e){e.classList.add('in');e.style.opacity='';e.style.transform=''})}});
  }});
  /* el rollo del inicio acompaña al scroll */
  G.to('.hero-vis',{y:-70,ease:'none',scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}});
  /* números */
  $$('[data-n]').forEach(function(e){
    var n=parseFloat(e.dataset.n),o={v:0};
    ST.create({trigger:e,start:'top 92%',once:true,onEnter:function(){G.to(o,{v:n,duration:1.4,ease:'power2.out',onUpdate:function(){e.textContent=Math.round(o.v)}})}});
  });
  /* escena: cómo funciona */
  var P=posicionesEscena(),its=$$('.sc-it'),ph=$$('.ph'),dots=$$('.pdots i'),prn=$('.sc-print'),ok=$('.sc-ok');
  its.forEach(function(im,k){var s=P.ini(k);G.set(im,{left:s.left,top:s.top,width:s.width})});
  G.set(ok,{opacity:0,y:12});
  var tl=G.timeline({defaults:{ease:'power2.inOut'}});
  tl.from(its,{opacity:0,scale:.5,duration:.5,stagger:.05},0);
  tl.to(its,{left:function(i){return P.fin(i).left},top:function(i){return P.fin(i).top},width:function(i){return P.fin(i).width},rotation:function(i){return P.fin(i).rot},duration:.9,stagger:.07},1.2);
  tl.fromTo(prn,{opacity:1,top:'0%'},{top:'100%',duration:.9,ease:'none'},2.8);
  tl.to(prn,{opacity:0,duration:.15},3.7);
  tl.to(ok,{opacity:1,y:0,duration:.4},3.7);
  tl.to({},{duration:.4},3.7);   /* pausa final */
  var fase=-1;
  function setFase(f){if(f===fase)return;fase=f;ph.forEach(function(p,i){p.classList.toggle('on',i===f)});dots.forEach(function(x,i){x.classList.toggle('on',i===f)})}
  ST.create({trigger:'.scene',start:'top top',end:'+=260%',pin:'.scene-pin',scrub:.6,animation:tl,
    onUpdate:function(s){setFase(s.progress<.28?0:s.progress<.66?1:2)}});
  setFase(0);
  window.addEventListener('load',function(){ST.refresh()});
}

/* ---------- arranque ---------- */
var inicial=d.getAttribute('data-elegida')?d.getAttribute('data-i'):'grafic';
aplicar(inicial);
if(d.getAttribute('data-elegida')){iniciar()}
else if(lenis){lenis.stop()}
})();
