/* Armá tu DTF: editor de lienzo (fabric + jsPDF). */
(function(){
'use strict';
/* ================= CONFIGURACIÓN ================= */
var W = 570;                 // ancho imprimible en mm (rollo 60 cm, 57 imprimibles)
var L_MIN = 1000;            // largo mínimo: 1 metro
var L_MAX = 5000;            // largo máximo del lienzo en pantalla: 5 metros
var GAP = 5;                 // separación entre diseños (mm)
var IMPRENTAS = window.IMPRENTAS;
var L = L_MIN;               // largo actual del lienzo en mm
var zoomMode = 'fit', Z = 1;
function imp(){return document.documentElement.getAttribute('data-i')||'grafic'}

function $(s){return document.querySelector(s)}
function $$(s){return Array.prototype.slice.call(document.querySelectorAll(s))}
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
var toastT;
function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on')},3200)}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function cm(mm){return Math.round(mm)/10}
function fmtCm(mm){return (Math.round(mm)/10).toString().replace('.',',')}
function numIn(el){var v=parseFloat(String(el.value).replace(',','.'));return isFinite(v)?v:NaN}

/* ================= colores de los controles ================= */
function aplicarColorControles(){
  var cs=getComputedStyle(document.documentElement), a=(cs.getPropertyValue('--acc')||'#A94097').trim();
  var P=fabric.Object.prototype;
  P.cornerColor=a; P.borderColor=a; P.cornerStrokeColor='#ffffff'; P.cornerStyle='circle'; P.transparentCorners=false;
  P.cornerSize=13;P.touchCornerSize=34; P.borderScaleFactor=2; P.padding=0; P.snapAngle=5; P.snapThreshold=4;
  P.lockUniScaling=true; P.touchCornerSize=40;
  canvas.getObjects().forEach(function(o){o.set({cornerColor:a,borderColor:a})}); canvas.requestRenderAll();
}

/* ================= lienzo ================= */
var canvas = new fabric.Canvas('c',{preserveObjectStacking:true,selection:true,stopContextMenu:true,fireRightClick:false,enableRetinaScaling:true,backgroundColor:null});
var extraProps=['dtfNombre','vector','nat'];

function pintarRegla(){
  var h='';for(var k=0;k*100<=L;k+=(L>2500?2:1))h+='<span style="top:'+(k*100*Z)+'px">'+(k*10)+'</span>';
  $('#rl').innerHTML=h;$('#rl').style.height=Math.round(L*Z)+'px';
}
function aplicarZoomValor(z){
  Z=z;canvas.setZoom(Z);canvas.setDimensions({width:Math.round(W*Z),height:Math.round(L*Z)});
  var sh=$('#sheet');sh.style.width=Math.round(W*Z)+'px';sh.style.height=Math.round(L*Z)+'px';sh.style.setProperty('--z',Z);
  $('#wl').textContent='57 CM';pintarRegla();canvas.calcOffset();canvas.requestRenderAll();
}
function aplicarZoom(){
  var st=$('#stage'), pad=window.innerWidth<900?54:70;
  var fitW=(st.clientWidth-pad-10)/W, fitH=(st.clientHeight-52)/L;
  var z;
  if(zoomMode==='fit')z=(L>1500)?fitW:Math.min(fitW,fitH);
  else if(zoomMode==='width')z=fitW;
  else z=Z;
  aplicarZoomValor(Math.min(4,Math.max(.08,z)));
}
window.addEventListener('resize',function(){aplicarZoom()});

/* ===== geometría ===== */
function rectOf(o){o.setCoords();var r=o.getBoundingRect(true,true);return {l:r.left,t:r.top,w:r.width,h:r.height}}
function objs(){return canvas.getObjects()}
function hits(a,b,gap){return !(a.l+a.w+gap<=b.l||b.l+b.w+gap<=a.l||a.t+a.h+gap<=b.t||b.t+b.h+gap<=a.t)}
function findSpot(w,h,ignore){
  var occ=objs().filter(function(o){return ignore.indexOf(o)<0}).map(rectOf);
  for(var y=0;y+h<=L+0.01;y+=5){
    for(var x=0;x+w<=W+0.01;x+=5){
      var r={l:x,t:y,w:w,h:h},ok=true;
      for(var i=0;i<occ.length;i++){if(hits(r,occ[i],GAP)){ok=false;
        // saltar al final del bloque ocupado para ir más rápido
        var nx=occ[i].l+occ[i].w+GAP; if(nx>x+5)x=Math.ceil(nx/5)*5-5; break}}
      if(ok)return {x:x,y:y};
    }
  }
  return null;
}
function moveBBoxTo(o,x,y){var r=rectOf(o);o.left+=x-r.l;o.top+=y-r.t;o.setCoords()}
function usado(){var m=0;objs().forEach(function(o){var r=rectOf(o);m=Math.max(m,r.t+r.h)});return Math.min(m,L)}

/* ===== alta de diseños ===== */
function rasterSVG(url,max){
  return fetch(url).then(function(r){return r.blob()}).then(function(b){
    return new Promise(function(res,rej){
      var u=URL.createObjectURL(b), im=new Image();
      im.onload=function(){
        var w=im.naturalWidth||800,h=im.naturalHeight||800,k=max/Math.max(w,h);
        var c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
        c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
        c.toBlob(function(bb){res(URL.createObjectURL(bb))},'image/png');
      };
      im.onerror=function(){URL.revokeObjectURL(u);rej(new Error('svg'))};
      im.src=u;
    });
  });
}
function srcListo(url,esSvg){return esSvg?rasterSVG(url,2400).then(function(u){return {url:u,vector:true}}):Promise.resolve({url:url,vector:false})}

function addImagen(url,nombre,opt){
  opt=opt||{};
  return new Promise(function(resolve,reject){
    fabric.Image.fromURL(url,function(img){
      if(!img||!img.width){reject(new Error('img'));return}
      var natW=img._element.naturalWidth||img.width, natH=img._element.naturalHeight||img.height;
      var ratio=natW/natH, wmm=opt.wmm||Math.min(100,Math.max(30,natW<300?natW/10:100));
      var hmm=wmm/ratio; if(hmm>180){hmm=180;wmm=hmm*ratio}
      img.set({dtfNombre:nombre,vector:!!opt.vector,nat:natW,originX:'left',originY:'top',left:0,top:0});
      img.scaleToWidth(wmm,true);
      var spot=opt.at||findSpot(wmm,hmm,[]);
      canvas.add(img);
      if(opt.cx!=null){moveBBoxTo(img,Math.max(0,Math.min(W-wmm,opt.cx-wmm/2)),Math.max(0,opt.cy-hmm/2))}
      else if(spot)moveBBoxTo(img,spot.x,spot.y);
      else {moveBBoxTo(img,0,0);toast('No hay lugar libre: movelo o agrandá el lienzo.')}
      if(!opt.silent){canvas.setActiveObject(img)}
      canvas.requestRenderAll();resolve(img);
    },{crossOrigin:'anonymous'});
  });
}
function addDiseno(d,opt){
  return srcListo(d.src,/\.svg(\?|$)/i.test(d.src)).then(function(s){
    opt=opt||{};opt.vector=s.vector;return addImagen(s.url,d.nombre,opt);
  }).catch(function(){toast('No se pudo cargar ese diseño.')});
}

/* ===== biblioteca ===== */
var DIS=[], catSel='Todos', qLib='';
function pintarLib(){
  var cats=['Todos'].concat(DIS.cats||[]);
  var tot=(DIS.list||[]).length;
  function nCat(c){return c==='Todos'?tot:(DIS.list||[]).filter(function(d){return d.cat===c}).length}
  var abierto=$('#cats').classList.contains('open');
  $('#cats').innerHTML='<button type="button" class="dd-b" aria-haspopup="listbox" aria-expanded="'+abierto+'"><span class="dd-k">Categoría</span><span class="dd-v">'+esc(catSel)+'</span><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
    +'<div class="dd-l" role="listbox" data-lenis-prevent>'+cats.map(function(c){return '<button type="button" role="option" aria-selected="'+(c===catSel)+'" class="dd-o'+(c===catSel?' on':'')+'" data-c="'+esc(c)+'"><span>'+esc(c)+'</span><small>'+nCat(c)+'</small></button>'}).join('')+'</div>';
  var q=qLib.trim().toLowerCase();
  var lista=(DIS.list||[]).filter(function(d){return (catSel==='Todos'||d.cat===catSel)&&(!q||d.nombre.toLowerCase().indexOf(q)>=0||d.cat.toLowerCase().indexOf(q)>=0)});
  $('#items').innerHTML=lista.map(function(d){return '<button type="button" class="it'+(d.oscuro?' dark':'')+'" draggable="true" data-id="'+esc(d.id)+'" title="'+esc(d.nombre)+'"><img src="'+esc(d.min||d.src)+'" alt="'+esc(d.nombre)+'" loading="lazy"><small>'+esc(d.nombre)+'</small></button>'}).join('');
  $('#libVacio').hidden=lista.length>0;
}
function byId(id){return (DIS.list||[]).filter(function(d){return d.id===id})[0]}
function ddCerrar(){var c=$('#cats');c.classList.remove('open');var b=c.querySelector('.dd-b');if(b)b.setAttribute('aria-expanded','false')}
$('#cats').addEventListener('click',function(e){
  var o=e.target.closest('[data-c]');
  if(o){catSel=o.dataset.c;ddCerrar();pintarLib();return}
  if(e.target.closest('.dd-b')){var c=$('#cats'),on=!c.classList.contains('open');c.classList.toggle('open',on);c.querySelector('.dd-b').setAttribute('aria-expanded',on)}
});
document.addEventListener('click',function(e){if(!e.target.closest('#cats'))ddCerrar()});
document.addEventListener('keydown',function(e){if(e.key==='Escape')ddCerrar()});
$('#qLib').addEventListener('input',function(){qLib=this.value;pintarLib()});
$('#items').addEventListener('click',function(e){var b=e.target.closest('.it');if(!b)return;var d=byId(b.dataset.id);if(d){addDiseno(d);if(window.innerWidth<900){var st=document.getElementById('stage');if(st)st.scrollIntoView({behavior:'smooth',block:'center'})}}});
$('#items').addEventListener('dragstart',function(e){var b=e.target.closest('.it');if(!b)return;e.dataTransfer.setData('text/plain',b.dataset.id);e.dataTransfer.effectAllowed='copy'});
var stageEl=$('#stage');
stageEl.addEventListener('dragover',function(e){e.preventDefault();stageEl.classList.add('dropping')});
stageEl.addEventListener('dragleave',function(){stageEl.classList.remove('dropping')});
stageEl.addEventListener('drop',function(e){
  e.preventDefault();stageEl.classList.remove('dropping');
  var id=e.dataTransfer.getData('text/plain'),d=byId(id);
  if(e.dataTransfer.files&&e.dataTransfer.files.length){subirArchivos(e.dataTransfer.files,e);return}
  if(!d)return;
  var r=$('#sheet').getBoundingClientRect();
  addDiseno(d,{cx:(e.clientX-r.left)/Z,cy:(e.clientY-r.top)/Z});
});
function subirArchivos(files,ev){
  Array.prototype.slice.call(files).forEach(function(f){
    if(!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type)){toast('Ese archivo no sirve. Usá PNG, JPG, WEBP o SVG.');return}
    var u=URL.createObjectURL(f), nom=f.name.replace(/\.[^.]+$/,'');
    srcListo(u,f.type==='image/svg+xml').then(function(s){return addImagen(s.url,nom,{vector:s.vector})}).catch(function(){toast('No se pudo abrir ese archivo.')});
  });
}
$('#upFile').addEventListener('change',function(){subirArchivos(this.files);this.value=''});

/* ===== selección / ajustes ===== */
function sel(){var a=canvas.getActiveObject();return a}
var uiT=null;
function refrescar(){ if(uiT)return; uiT=requestAnimationFrame(function(){uiT=null;pintarSel();pintarEstado()}) }
function pintarSel(){
  var a=sel(), box=$('#selBox'), vacio=$('#selVacio');
  if(!a){box.hidden=true;vacio.hidden=false;return}
  box.hidden=false;vacio.hidden=true;
  var multi=a.type==='activeSelection';
  $('#selNom').textContent=multi?(a.size()+' diseños elegidos'):(a.dtfNombre||'Diseño');
  var r=rectOf(a);
  var wE=$('#selW'),hE=$('#selH');
  if(document.activeElement!==wE)wE.value=cm(multi?r.w:a.getScaledWidth());
  if(document.activeElement!==hE)hE.value=cm(multi?r.h:a.getScaledHeight());
  [wE,hE,$('#selLock'),$('#aRot'),$('#aFlip'),$('#aCop'),$('#aFill'),$('#nCop')].forEach(function(e){e.disabled=multi});
}
function pintarEstado(){
  var u=usado(), n=objs().length;
  $('#sLienzo').textContent='57 × '+fmtCm(L)+' cm';
  $('#sUsado').textContent=fmtCm(u)+' cm';
  $('#sCant').textContent=n;$('#sMetros').textContent=(Math.ceil(L/1000-0.0001))+(Math.ceil(L/1000-0.0001)===1?' metro':' metros');
  var av=[], fuera=[], solap=0, baja=[], bs=objs().map(function(o){return {o:o,r:rectOf(o)}});
  bs.forEach(function(x,i){
    var r=x.r; if(r.l<-1||r.t<-1||r.l+r.w>W+1||r.t+r.h>L+1)fuera.push(x.o);
    for(var j=i+1;j<bs.length;j++){if(hits(r,bs[j].r,-1))solap++}
    if(!x.o.vector&&x.o.nat){var dpi=x.o.nat/(x.o.getScaledWidth()/25.4);if(dpi<130)baja.push(x.o)}
  });
  if(fuera.length)av.push('<div class="warn"><span>'+(fuera.length===1?'1 diseño se sale del lienzo y se va a cortar.':fuera.length+' diseños se salen del lienzo y se van a cortar.')+'<button type="button" id="bDentro">Traerlos adentro</button></span></div>');
  if(baja.length)av.push('<div class="warn info"><span>'+(baja.length===1?'1 imagen tiene poca calidad':baja.length+' imágenes tienen poca calidad')+' para ese tamaño y puede salir pixelada. Probá achicarla o subir una más grande.</span></div>');
  if(solap)av.push('<div class="warn info"><span>'+(solap===1?'1 par de diseños se toca o se superpone.':solap+' pares de diseños se tocan o se superponen.')+' Si lo hiciste a propósito, está bien.</span></div>');
  $('#avisos').innerHTML=av.join('');
  $('#bUndo').disabled=hIdx<=0;$('#bRedo').disabled=hIdx>=hist.length-1;
}
$('#avisos').addEventListener('click',function(e){if(e.target.id==='bDentro'){traerAdentro()}});
function traerAdentro(){
  objs().forEach(function(o){var r=rectOf(o),nx=Math.min(Math.max(r.l,0),Math.max(0,W-r.w)),ny=Math.min(Math.max(r.t,0),Math.max(0,L-r.h));if(nx!==r.l||ny!==r.t)moveBBoxTo(o,nx,ny)});
  canvas.requestRenderAll();guardarHist();refrescar();
}
['selection:created','selection:updated','selection:cleared','object:moving','object:scaling','object:rotating','object:modified','object:added','object:removed'].forEach(function(ev){canvas.on(ev,refrescar)});

/* ===== medida en vivo sobre el diseño elegido ===== */
function pintarMedida(){
  var mw=$('#medW'),mh=$('#medH'),a=sel();
  if(!mw||!mh)return;
  if(!a){mw.hidden=true;mh.hidden=true;return}
  var r=rectOf(a);
  mw.textContent='↔ '+fmtCm(r.w)+' cm';
  mh.textContent='↕ '+fmtCm(r.h)+' cm';
  mw.hidden=false;mh.hidden=false;
  /* ancho: debajo del diseño, centrado (arriba si no hay lugar) */
  var half=mw.offsetWidth/2+4, x=Math.min(Math.max((r.l+r.w/2)*Z,half),W*Z-half);
  var y=(r.t+r.h)*Z+12;
  if(y+30>L*Z)y=Math.max(4,r.t*Z-36);
  mw.style.left=x+'px';mw.style.top=y+'px';
  /* alto: a la derecha del diseño, centrado (a la izquierda si no hay lugar) */
  var cy=Math.min(Math.max((r.t+r.h/2)*Z,14),L*Z-14), rx=(r.l+r.w)*Z+12;
  var izq=rx+mh.offsetWidth>W*Z+34;
  mh.classList.toggle('izq',izq);
  mh.style.left=(izq?Math.max(r.l*Z-12,mh.offsetWidth+4):rx)+'px';mh.style.top=cy+'px';
}
['selection:created','selection:updated','selection:cleared','object:moving','object:scaling','object:rotating','object:modified','object:removed','after:render'].forEach(function(ev){canvas.on(ev,pintarMedida)});

function setSize(dim,val){
  var a=sel();if(!a||a.type==='activeSelection'||!isFinite(val)||val<=0)return;
  var mm=Math.min(val*10,2000), lock=$('#selLock').checked, wmm=a.getScaledWidth(), hmm=a.getScaledHeight();
  if(dim==='w'){
    if(lock)a.scaleToWidth(mm,true);else a.set('scaleX',a.scaleX*mm/wmm);
  }else{
    if(lock)a.scaleToHeight(mm,true);else a.set('scaleY',a.scaleY*mm/hmm);
  }
  a.lockUniScaling=false; a.setCoords();canvas.requestRenderAll();refrescar();
}
function liga(id,dim){var e=$(id);e.addEventListener('input',function(){var v=numIn(e);if(isFinite(v))setSize(dim,v);var a=sel();if(a&&$('#selLock').checked){var o=dim==='w'?$('#selH'):$('#selW');o.value=cm(dim==='w'?a.getScaledHeight():a.getScaledWidth())}});e.addEventListener('change',guardarHist)}
liga('#selW','w');liga('#selH','h');

function selObjs(){var a=sel();if(!a)return [];return a.type==='activeSelection'?a.getObjects().slice():[a]}
function clonar(lista,offset){
  return Promise.all(lista.map(function(o){return new Promise(function(res){
    var r0=rectOf(o);
    o.clone(function(c){
      var gr=o.group; // dentro de ActiveSelection las coordenadas son relativas
      c.set({dtfNombre:o.dtfNombre,vector:o.vector,nat:o.nat});
      res({c:c,o:o});
    },extraProps);
  })}));
}
function duplicar(){
  var lista=selObjs();if(!lista.length)return;
  canvas.discardActiveObject();
  clonar(lista).then(function(rs){
    var nuevos=[];
    rs.forEach(function(p){
      var r=rectOf(p.o),c=p.c; canvas.add(c);
      // ubicar la copia: al lado o en un lugar libre; si no hay, corrida 10 mm
      var spot=lista.length===1?findSpot(r.w,r.h,[c]):null;
      if(spot)moveBBoxTo(c,spot.x,spot.y);else moveBBoxTo(c,r.l+10,r.t+10);
      nuevos.push(c);
    });
    if(nuevos.length===1)canvas.setActiveObject(nuevos[0]);
    else canvas.setActiveObject(new fabric.ActiveSelection(nuevos,{canvas:canvas}));
    canvas.requestRenderAll();guardarHist();
  });
}
function repetir(n){
  var a=sel();if(!a||a.type==='activeSelection')return;
  var r=rectOf(a),hecho=0,chain=Promise.resolve();
  for(var i=0;i<n;i++){chain=chain.then(function(){return new Promise(function(res){
    var spot=findSpot(r.w,r.h,[]);if(!spot){res(false);return}
    a.clone(function(c){c.set({dtfNombre:a.dtfNombre,vector:a.vector,nat:a.nat});canvas.add(c);moveBBoxTo(c,spot.x,spot.y);hecho++;res(true)},extraProps);
  }).then(function(ok){if(!ok)throw 'fin'})})}
  chain.catch(function(){}).then(function(){
    canvas.requestRenderAll();guardarHist();
    toast(hecho===n?'Listo: sumé '+hecho+' copias.':(hecho?'Entraron '+hecho+' copias; no hay más lugar.':'No hay lugar libre para más copias.'));
  });
}
function eliminar(){
  var l=selObjs();if(!l.length)return;canvas.discardActiveObject();l.forEach(function(o){canvas.remove(o)});canvas.requestRenderAll();guardarHist();
}
function girar(){var a=sel();if(!a||a.type==='activeSelection')return;var r=rectOf(a),cx=r.l+r.w/2,cy=r.t+r.h/2;a.rotate(((a.angle||0)+90)%360);a.setCoords();var r2=rectOf(a);moveBBoxTo(a,Math.max(0,cx-r2.w/2),Math.max(0,cy-r2.h/2));canvas.requestRenderAll();guardarHist();refrescar()}
function espejar(){var a=sel();if(!a||a.type==='activeSelection')return;a.set('flipX',!a.flipX);canvas.requestRenderAll();guardarHist()}
function centrar(){var l=selObjs();if(!l.length)return;var a=sel(),r=rectOf(a);moveBBoxTo(a,(W-r.w)/2,r.t);canvas.requestRenderAll();guardarHist();refrescar()}
$('#aDup').onclick=duplicar;$('#aDel').onclick=eliminar;$('#aRot').onclick=girar;$('#aFlip').onclick=espejar;$('#aCenter').onclick=centrar;
$('#aCop').onclick=function(){var n=parseInt($('#nCop').value,10);if(!(n>=1))n=1;repetir(Math.min(n,200))};
$('#aFill').onclick=function(){repetir(200)};

function acomodar(){
  var l=objs().slice();if(!l.length)return;
  canvas.discardActiveObject();
  var items=l.map(function(o){return {o:o,r:rectOf(o)}}).sort(function(a,b){return b.r.h-a.r.h||b.r.w-a.r.w});
  var x=0,y=0,rowH=0,sobra=0;
  items.forEach(function(it){
    if(x>0&&x+it.r.w>W){x=0;y+=rowH+GAP;rowH=0}
    moveBBoxTo(it.o,x,y);
    if(y+it.r.h>L+0.5)sobra++;
    x+=it.r.w+GAP;rowH=Math.max(rowH,it.r.h);
  });
  var fin=0;items.forEach(function(it){var r=rectOf(it.o);fin=Math.max(fin,r.t+r.h)});
  if(fin>L){setLargo(Math.ceil(fin/100)*100)}
  canvas.requestRenderAll();guardarHist();refrescar();
  toast(fin>L_MAX?'Acomodé todo, pero '+sobra+' no entra ni en 5 metros.':'Acomodé todo. Revisalo y ajustá lo que quieras.');
}
$('#bAuto').onclick=acomodar;
function setLargo(mm){
  mm=Math.max(L_MIN,Math.min(L_MAX,Math.round(mm/10)*10));L=mm;$('#largo').value=cm(mm);aplicarZoom();refrescar();
}
$('#largo').addEventListener('change',function(){var v=numIn(this);if(isFinite(v))setLargo(v*10);else this.value=cm(L)});
$('#bAjustaLargo').onclick=function(){var u=usado();if(!u){toast('Todavía no pusiste ningún diseño.');return}setLargo(Math.ceil(u/100)*100)};
$('#bMasMetro').onclick=function(){setLargo(L+1000);toast('Lienzo de '+fmtCm(L)+' cm.')};

/* ===== zoom / fondo ===== */
$('#bFit').onclick=function(){zoomMode='fit';aplicarZoom()};
$('#bZp').onclick=function(){zoomMode='manual';aplicarZoomValor(Math.min(4,Z*1.25))};
$('#bZm').onclick=function(){zoomMode='manual';aplicarZoomValor(Math.max(.08,Z/1.25))};
$('#bgChips').addEventListener('click',function(e){var b=e.target.closest('[data-bg]');if(!b)return;$$('#bgChips .chip').forEach(function(c){c.classList.toggle('on',c===b)});$('#sheet').className='bg-'+b.dataset.bg});

/* ===== deshacer / rehacer ===== */
var hist=[], hIdx=-1, cargandoH=false, hT=null;
function snap(){return JSON.stringify(canvas.toJSON(extraProps))}
function guardarHist(){
  if(cargandoH)return;
  clearTimeout(hT);hT=setTimeout(function(){
    var s=snap();if(hist[hIdx]===s)return;
    hist=hist.slice(0,hIdx+1);hist.push(s);if(hist.length>40)hist.shift();hIdx=hist.length-1;refrescar();
  },200);
}
function irHist(i){
  if(i<0||i>=hist.length)return;cargandoH=true;hIdx=i;canvas.discardActiveObject();
  canvas.loadFromJSON(hist[i],function(){cargandoH=false;aplicarColorControles();canvas.renderAll();refrescar()});
}
$('#bUndo').onclick=function(){clearTimeout(hT);var s=snap();if(hist[hIdx]!==s){hist=hist.slice(0,hIdx+1);hist.push(s);hIdx=hist.length-1}irHist(hIdx-1)};
$('#bRedo').onclick=function(){irHist(hIdx+1)};
canvas.on('object:modified',guardarHist);canvas.on('object:added',guardarHist);canvas.on('object:removed',guardarHist);

/* ===== teclado ===== */
document.addEventListener('keydown',function(e){
  var t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;
  var a=sel(),k=e.key,ctrl=e.ctrlKey||e.metaKey;
  if(ctrl&&(k==='z'||k==='Z')){e.preventDefault();$('#bUndo').click();return}
  if(ctrl&&(k==='y'||k==='Y')){e.preventDefault();$('#bRedo').click();return}
  if(!a)return;
  if(k==='Delete'||k==='Backspace'){e.preventDefault();eliminar()}
  else if(ctrl&&(k==='d'||k==='D')){e.preventDefault();duplicar()}
  else if(/^Arrow/.test(k)){e.preventDefault();var s=e.shiftKey?10:1;a.set({left:a.left+(k==='ArrowRight'?s:k==='ArrowLeft'?-s:0),top:a.top+(k==='ArrowDown'?s:k==='ArrowUp'?-s:0)});a.setCoords();canvas.requestRenderAll();guardarHist();refrescar()}
});

/* ================= exportar ================= */
function esMovil(){return window.matchMedia('(pointer:coarse)').matches}
function busy(on,t){$('#busy').classList.toggle('on',!!on);if(t)$('#busyT').textContent=t}
function nextFrame(){return new Promise(function(r){setTimeout(r,30)})}
function nombreArchivo(ext){
  var n=($('#cNom').value||'').trim().replace(/[^\w\- ]+/g,'').replace(/\s+/g,'-').slice(0,30);
  return 'DTF-'+(n?n+'-':'')+'57x'+fmtCm(L).replace(',','_')+'cm.'+ext;
}
/* ===== línea de corte: contorno exterior de cada diseño, como vector en el PDF ===== */
function contornosDe(el){
  var MAXD=700,sc=Math.min(1,MAXD/Math.max(el.width,el.height));
  var w=Math.max(3,Math.round(el.width*sc)),h=Math.max(3,Math.round(el.height*sc));
  var cv=document.createElement('canvas');cv.width=w+2;cv.height=h+2;   // 1 px de borde vacío para que el trazado no se salga
  var cx=cv.getContext('2d');cx.drawImage(el,1,1,w,h);
  var W2=w+2,H2=h+2,px=cx.getImageData(0,0,W2,H2).data,m=new Uint8Array(W2*H2),n=0;
  for(var i=0;i<W2*H2;i++){if(px[i*4+3]>=128){m[i]=1;n++}}
  var lab=new Int32Array(W2*H2),comps=[],D=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  for(var s=0;s<W2*H2;s++){
    if(!m[s]||lab[s])continue;
    var id=comps.length+1,q=[s],cnt=0;lab[s]=id;
    while(q.length){var c=q.pop();cnt++;var cx0=c%W2,cy0=(c/W2)|0;
      for(var d=0;d<8;d++){var nx=cx0+D[d][0],ny=cy0+D[d][1];if(nx<0||ny<0||nx>=W2||ny>=H2)continue;var ni=ny*W2+nx;if(m[ni]&&!lab[ni]){lab[ni]=id;q.push(ni)}}}
    comps.push({id:id,start:s,cnt:cnt});
  }
  var out=[];
  comps.forEach(function(cp){
    if(cp.cnt<Math.max(12,n*0.004))return;
    var sx=cp.start%W2,sy=(cp.start/W2)|0,x=sx,y=sy,pd=4,pts=[[x,y]],first=null,guard=0;
    function on(a,b){return a>=0&&b>=0&&a<W2&&b<H2&&m[b*W2+a]&&lab[b*W2+a]===cp.id}
    while(guard++<W2*H2*4){
      var nx=-1,ny=-1,wd=-1;
      for(var i2=1;i2<=8;i2++){var dd=(pd+i2)%8,tx=x+D[dd][0],ty=y+D[dd][1];
        if(on(tx,ty)){nx=tx;ny=ty;wd=(pd+i2-1)%8;break}}
      if(nx<0)break;                                   // pixel aislado
      var wx=x+D[wd][0],wy=y+D[wd][1],vx=wx-nx,vy=wy-ny,np=4;
      for(var k=0;k<8;k++){if(D[k][0]===vx&&D[k][1]===vy){np=k;break}}
      if(first===null)first=nx+','+ny;
      else if(x===sx&&y===sy&&(nx+','+ny)===first)break;
      x=nx;y=ny;pd=np;pts.push([x,y]);
    }
    if(pts.length<8)return;
    if(pts.length>1&&pts[0][0]===pts[pts.length-1][0]&&pts[0][1]===pts[pts.length-1][1])pts.pop();
    var far=0,fd=-1;for(var f=1;f<pts.length;f++){var dd2=(pts[f][0]-pts[0][0])*(pts[f][0]-pts[0][0])+(pts[f][1]-pts[0][1])*(pts[f][1]-pts[0][1]);if(dd2>fd){fd=dd2;far=f}}
    var A=simplificar(pts.slice(0,far+1),0.7),B2=simplificar(pts.slice(far).concat([pts[0]]),0.7);
    out.push(A.concat(B2.slice(1,-1)).map(function(p){return [(p[0]-1)/w*el.width,(p[1]-1)/h*el.height]}));
  });
  return out;
}
function simplificar(p,eps){
  if(p.length<4)return p;
  var keep=new Uint8Array(p.length);keep[0]=keep[p.length-1]=1;
  var st=[[0,p.length-1]];
  while(st.length){
    var r=st.pop(),a=p[r[0]],b=p[r[1]],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.sqrt(dx*dx+dy*dy)||1,mx=0,mi=-1;
    for(var i=r[0]+1;i<r[1];i++){var d=Math.abs((p[i][0]-a[0])*dy-(p[i][1]-a[1])*dx)/L;if(d>mx){mx=d;mi=i}}
    if(mx>eps&&mi>0){keep[mi]=1;st.push([r[0],mi],[mi,r[1]])}
  }
  return p.filter(function(_,i){return keep[i]});
}
var pdfLib=null;
function cargarPDF(){
  if(window.jspdf)return Promise.resolve();
  if(pdfLib)return pdfLib;
  pdfLib=new Promise(function(ok,no){var s=document.createElement('script');s.src='vendor/jspdf.umd.min.js';s.onload=ok;s.onerror=function(){pdfLib=null;no(new Error('jspdf'))};document.head.appendChild(s)});
  return pdfLib;
}
function buildPDF(){return cargarPDF().then(armarPDF)}
function armarPDF(){
  canvas.discardActiveObject();canvas.renderAll();
  var jsPDF=window.jspdf.jsPDF;
  var doc=new jsPDF({orientation:'p',unit:'mm',format:[W,L],compress:true});
  var lista=objs().slice(),i=0,cortes=[];
  function paso(){
    if(i>=lista.length)return Promise.resolve();
    var o=lista[i++];
    busy(true,'Armando tu archivo… '+i+' de '+lista.length);
    return nextFrame().then(function(){
      var r=rectOf(o), srcPpm=o.nat?o.nat/(o.getScaledWidth()):Infinity;     // píxeles por mm que tiene la imagen original
      var ppm=Math.min(300/25.4,Math.max(2,srcPpm));
      var maxPx=40e6;if(r.w*ppm*r.h*ppm>maxPx)ppm=Math.sqrt(maxPx/(r.w*r.h));
      if(o.vector)ppm=Math.min(300/25.4,ppm);
      var el=o.toCanvasElement({multiplier:ppm,enableRetinaScaling:false});
      doc.addImage(el,'PNG',r.l,r.t,r.w,r.h,undefined,'FAST');
      try{contornosDe(el).forEach(function(pl){cortes.push({pl:pl,k:r.w/el.width,x:r.l,y:r.t})})}catch(err){console.warn('contorno',err)}
      el.width=el.height=1;
    }).then(paso);
  }
  return paso().then(function(){
    doc.setDrawColor(0,0,0);doc.setLineWidth(0.3);
    cortes.forEach(function(c){
      var p=c.pl.map(function(q){return [c.x+q[0]*c.k,c.y+q[1]*c.k]});
      var rel=[];for(var t=1;t<p.length;t++)rel.push([p[t][0]-p[t-1][0],p[t][1]-p[t-1][1]]);
      rel.push([p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1]]);
      doc.lines(rel,p[0][0],p[0][1],[1,1],'S',true);
    });
    busy(false);return doc.output('blob');
  });
}
function buildPNG(){
  canvas.discardActiveObject();
  var maxA=esMovil()?15e6:64e6, ppm=Math.min(300/25.4,Math.sqrt(maxA/(W*L)),15000/Math.max(W,L));
  var z0=Z,w0=canvas.getWidth(),h0=canvas.getHeight();
  canvas.setZoom(1);canvas.setDimensions({width:W,height:L});
  var data=canvas.toDataURL({format:'png',multiplier:ppm,enableRetinaScaling:false});
  canvas.setZoom(z0);canvas.setDimensions({width:w0,height:h0});canvas.requestRenderAll();
  return fetch(data).then(function(r){return r.blob()});
}
function bajar(blob,nombre){
  var a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=nombre;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(u);a.remove()},4000);
}
function abrirEnvio(){
  cargarPDF().catch(function(){});
  if(!objs().length){toast('Primero sumá algún diseño al lienzo.');return}
  var c=IMPRENTAS[imp()]||IMPRENTAS.grafic, u=usado();
  $('#oTit').textContent='Enviar a '+c.nombre;
  $('#oRes').textContent='Tu lienzo: 57 × '+fmtCm(L)+' cm · usás '+fmtCm(u)+' cm de largo · '+objs().length+' diseños.';
  var nom=lsGet('dtf_nombre');if(nom&&!$('#cNom').value)$('#cNom').value=nom;
  $('#oPasos').innerHTML='';
  $('#ov').classList.add('on');
}
function mensaje(){
  var c=IMPRENTAS[imp()]||IMPRENTAS.grafic, n=($('#cNom').value||'').trim(), nota=($('#cNota').value||'').trim();
  return 'Hola '+c.corto+'! '+(n?'Soy '+n+'. ':'')+'Armé mi lienzo de DTF: 57 x '+fmtCm(L)+' cm (uso '+fmtCm(usado())+' cm de largo, '+objs().length+' diseños). Te mando el archivo para el presupuesto y la impresión.'+(nota?'\nAclaraciones: '+nota:'');
}
$('#bEnviar').onclick=abrirEnvio;
$('#oX').onclick=function(){$('#ov').classList.remove('on')};
$('#ov').addEventListener('click',function(e){if(e.target===this)this.classList.remove('on')});
$('#cNom').addEventListener('change',function(){lsSet('dtf_nombre',this.value.trim())});
$('#oPdf').onclick=function(){buildPDF().then(function(b){bajar(b,nombreArchivo('pdf'));toast('Listo, se descargó el PDF.')}).catch(function(e){busy(false);toast('No se pudo armar el PDF.');console.error(e)})};
$('#oPng').onclick=function(){busy(true,'Armando tu PNG…');nextFrame().then(buildPNG).then(function(b){busy(false);bajar(b,nombreArchivo('png'));toast('Listo, se descargó el PNG.')}).catch(function(e){busy(false);toast('No se pudo armar el PNG.');console.error(e)})};
function enviarWsp(compartir){
  var c=IMPRENTAS[imp()]||IMPRENTAS.grafic, url='https://wa.me/'+c.wsp+'?text='+encodeURIComponent(mensaje());
  lsSet('dtf_nombre',($('#cNom').value||'').trim());
  buildPDF().then(function(b){
    var file=new File([b],nombreArchivo('pdf'),{type:'application/pdf'});
    if(compartir&&navigator.canShare&&navigator.canShare({files:[file]})){
      return navigator.share({files:[file],text:mensaje()}).catch(function(e){if(e&&e.name==='AbortError')return;throw e});
    }
    bajar(b,file.name);
    $('#oPasos').innerHTML='<li>Se descargó tu archivo PDF.</li><li>Se abre WhatsApp con el mensaje listo.</li><li>Tocá el clip y adjuntá el PDF que se descargó.</li><li>Mandalo y listo: te pasamos el presupuesto.</li>';
    setTimeout(function(){window.location.href=url},900);
  }).catch(function(e){busy(false);toast('No se pudo armar el archivo.');console.error(e)});
}
var puedeComp=esMovil()&&!!navigator.canShare;
$('#oWsp').onclick=function(){enviarWsp(puedeComp)};


/* ================= contadores con − y + ================= */
$$('input[type=number].inp').forEach(function(el){
  var w=document.createElement('div');w.className='stp';el.parentNode.insertBefore(w,el);
  function mk(t,d,l){
    var b=document.createElement('button');b.type='button';b.className='stp-b';b.textContent=t;b.setAttribute('aria-label',l);
    var rep=null,hold=null;
    function paso(){try{d<0?el.stepDown():el.stepUp()}catch(e){}el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}
    function stop(){clearTimeout(hold);clearInterval(rep)}
    b.addEventListener('pointerdown',function(e){if(e.button)return;paso();hold=setTimeout(function(){rep=setInterval(paso,80)},420)});
    ['pointerup','pointerleave','pointercancel'].forEach(function(ev){b.addEventListener(ev,stop)});
    b.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();paso()}});
    return b;
  }
  w.appendChild(mk('\u2212',-1,'Restar'));w.appendChild(el);w.appendChild(mk('+',1,'Sumar'));
});

/* ================= pestañas del celular ================= */
$('#tabsM').addEventListener('click',function(e){var b=e.target.closest('[data-tab]');if(!b)return;$('#editor').setAttribute('data-tab',b.dataset.tab);$$('#tabsM .chip').forEach(function(c){c.classList.toggle('on',c===b)})});

/* ================= arranque ================= */
fetch('disenos.json').then(function(r){return r.json()}).then(function(j){DIS={list:j.disenos||[],cats:j.categorias||[]};pintarLib()}).catch(function(){$('#libVacio').hidden=false;$('#libVacio').textContent='No se pudieron cargar los diseños. Podés subir el tuyo.'});
setLargo(L_MIN);
guardarHist();
aplicarColorControles();

/* ===== pantalla completa del editor (compu) ===== */
var ed=$('#editor');
function pantallaCompleta(on){
  ed.classList.toggle('ed-full',on);document.documentElement.classList.toggle('ed-lock',on);
  if(window.__lenis){on?window.__lenis.stop():window.__lenis.start()}
  $('#bFull').textContent=on?'Salir de pantalla completa':'Pantalla completa';
  setTimeout(function(){aplicarZoom()},60);
}
$('#bFull').onclick=function(){pantallaCompleta(!ed.classList.contains('ed-full'))};
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&ed.classList.contains('ed-full'))pantallaCompleta(false)});
if('ResizeObserver' in window)new ResizeObserver(function(){aplicarZoom()}).observe($('#stage'));

window.DTF={refreshColors:aplicarColorControles,fit:aplicarZoom,canvas:canvas,add:addDiseno,buildPDF:buildPDF,buildPNG:buildPNG,acomodar:acomodar,usado:usado,setLargo:setLargo,get L(){return L},get Z(){return Z}};
})();
