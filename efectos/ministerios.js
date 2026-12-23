/* Visor de los ministerios: puertas que se abren y fotos a pantalla completa.
   Las puertas ya vienen dibujadas por components/Ministerios.tsx; aquí se les da vida. */
import {aHex,escalaNombre,esLargo,tinta} from '../contenido/colores';
const color=m=>`--c:${aHex(m.color)};--ci:${tinta(m.color)};--k:${escalaNombre(m.nombre)}`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

export function iniciarMinisterios(MIN,{siguiente,salir}={siguiente:'Siguiente',salir:'Salir'}){
const caja=document.getElementById('mins');if(!caja)return;
const dlg=document.getElementById('minDlg'),quieto=matchMedia('(prefers-reduced-motion: reduce)').matches;
const puertas=[...caja.children],activa=p=>puertas.forEach(x=>x.classList.toggle('on',x===p));
puertas.forEach(p=>{p.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')activa(p);});p.addEventListener('focus',()=>{if(p.matches(':focus-visible'))activa(p);});p.addEventListener('click',()=>{activa(p);abrir(+p.dataset.i);});});

const vistos=new Set();
let reloj=0,actual=0,ocupado=false,paso=()=>{};
/* la rueda y el panel táctil siguen mandando impulso después del gesto: uno nuevo empieza tras una pausa */
let rueda=-1e9,gira=0,nuevo=true,frena=false,tramo=0,gesto=false,enFin=false;
dlg.addEventListener('wheel',e=>{nuevo=e.timeStamp-rueda>200;rueda=e.timeStamp;if(nuevo)frena=false;},{passive:true,capture:true});
const EASE='cubic-bezier(.65,0,.2,1)',SALE='cubic-bezier(.16,1,.3,1)';
const recorte=(r,b)=>`inset(${Math.max(0,r.top-b.top)}px ${Math.max(0,b.right-r.right)}px ${Math.max(0,b.bottom-r.bottom)}px ${Math.max(0,r.left-b.left)}px round ${r.radio||0}px)`;
const PLENO='inset(0px 0px 0px 0px round 0px)';
/* textos y fotos entran uno tras otro */
function entrar(desde){if(quieto)return;const q=s=>[...dlg.querySelectorAll(s)],h=dlg.querySelector('h2');dlg.classList.add('entra');const alto=matchMedia('(max-aspect-ratio:1/1)').matches,l=MIN[actual].lado,lado=alto?(l==='der'||l==='arr'?'translateY(120px)':'translateY(-120px)'):{izq:'translateX(140px)',der:'translateX(-140px)',aba:'translateY(-120px)',arr:'translateY(120px)'}[l];
  if(desde){const r=h.getBoundingClientRect(),e=desde.fs/parseFloat(getComputedStyle(h).fontSize);h.style.transformOrigin='0 0';h.animate([{transform:`translate(${desde.x-r.left}px,${desde.y-r.top}px) scale(${e})`},{transform:'none'}],{duration:750,easing:EASE});}
  else h.animate([{transform:'translateY(40px)',opacity:0},{transform:'none',opacity:1}],{duration:700,delay:180,easing:SALE,fill:'backwards'});
  q('.m-txt>div>*').forEach((e,j)=>e.animate([{transform:'translateY(28px)',opacity:0},{transform:'none',opacity:1}],{duration:700,delay:(desde?420:280)+j*90,easing:SALE,fill:'backwards'}));
  q('.m-tira>*').slice(0,3).forEach((e,j)=>e.animate([{transform:lado,opacity:0},{transform:'none',opacity:1}],{duration:900,delay:(desde?260:160)+j*110,easing:SALE,fill:'backwards'}));
  setTimeout(()=>dlg.classList.remove('entra'),1300);}
/* el color del siguiente ministerio crece hasta llenar la pantalla */
async function cambiar(i){if(ocupado)return;const b=dlg.querySelector('.m-sig');if(quieto||!b){abrir(i);return;}
  ocupado=true;parar();const t=b.querySelector('strong'),r=t.getBoundingClientRect(),fs=parseFloat(getComputedStyle(t).fontSize),d=dlg.getBoundingClientRect(),tela=document.createElement('div');
  tela.className='m-tela';tela.style.cssText=color(MIN[i]);tela.innerHTML=`<strong style="left:${r.left-d.left}px;top:${r.top-d.top}px;font-size:${fs}px;line-height:.95">${esc(MIN[i].nombre)}</strong>`;dlg.append(tela);
  try{await tela.animate([{clipPath:recorte(b.getBoundingClientRect(),d)},{clipPath:PLENO}],{duration:620,easing:EASE}).finished;}catch(e){}
  ocupado=false;if(!dlg.open)return;abrir(i,{x:r.left,y:r.top,fs});if(!(history.state&&history.state.min))cerrar();}
/* al cerrar, vuelve a encogerse hasta su tarjeta */
async function cerrar(){if(!dlg.open||ocupado)return;parar();const p=puertas[actual],r=p.getBoundingClientRect();if(!quieto&&r.bottom>0&&r.top<innerHeight){ocupado=true;try{await dlg.animate([{clipPath:PLENO},{clipPath:recorte({top:r.top,left:r.left,right:r.right,bottom:r.bottom,radio:14},dlg.getBoundingClientRect())}],{duration:480,easing:EASE,fill:'forwards'}).finished;}catch(e){}ocupado=false;}
  dlg.close();dlg.getAnimations().forEach(a=>a.cancel());}
const parar=()=>{clearInterval(reloj);reloj=0;};
function abrir(i,desde){parar();actual=i;frena=true;activa(puertas[i]);const sig=(i+1)%MIN.length,m=MIN[i],s=MIN[sig],N=m.medios.length;vistos.add(i);dispatchEvent(new CustomEvent('ministerio',{detail:m.nombre}));const todos=vistos.size===MIN.length;
  dlg.className='min l-'+m.lado;dlg.style.cssText=color(m);
  dlg.innerHTML=`<div class="m-txt${esLargo(m.nombre)?' largo':''}"><h2 id="minTitle">${esc(m.nombre)}</h2><div><p class="lead">${esc(m.descripcion)}</p><blockquote>“${esc(m.cita.texto)}”<span>${esc(m.cita.ref)}</span></blockquote></div></div>
  <div class="m-tira" tabindex="0" role="group" aria-label="Fotos de ${esc(m.nombre)}">${m.medios.map((e,j)=>e.video?`<figure><video src="${esc(e.video)}" poster="${esc(e.poster)}" aria-label="${esc(e.alt)}" muted loop playsinline preload="none"></video></figure>`:`<figure><img ${e.srcSet?`srcset="${esc(e.srcSet)}" sizes="(max-width:600px) and (max-aspect-ratio:1/1) 100vw, 75vh" `:''}src="${esc(e.src)}" alt="${esc(e.alt)}" ${j>1?'loading="lazy" ':''}decoding="async" draggable="false"></figure>`).join('')}<div class="m-sig${todos?' sale':''}" style="${color(s)}"><button type="button" class="m-ir"><span>${esc(siguiente)}<strong>${esc(s.nombre)}</strong></span></button>${todos?'<button type="button" class="m-fin">'+esc(salir)+'<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg></button>':''}</div></div>
  <div class="m-seg" aria-hidden="true">${m.medios.map(()=>'<i></i>').join('')}</div>
  <button type="button" class="m-x">Cerrar</button>`;
  const tira=dlg.querySelector('.m-tira'),items=[...tira.children],seg=[...dlg.querySelectorAll('.m-seg i')];
  const fin=()=>tira.scrollLeft>=tira.scrollWidth-tira.clientWidth-3;
  /* deslizamiento propio: más largo y suave que el del navegador */
  let viaje=0;const quietoYa=()=>{cancelAnimationFrame(viaje);viaje=0;tira.classList.remove('va');};
  const ir=e=>{if(!e)return;const a=tira.scrollLeft,z=Math.min(e.offsetLeft,tira.scrollWidth-tira.clientWidth);quietoYa();if(quieto){tira.scrollLeft=z;return;}tira.classList.add('va');let t0=0;const f=t=>{t0=t0||t;const p=Math.min(1,(t-t0)/680);tira.scrollLeft=a+(z-a)*(p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2);if(p<1)viaje=requestAnimationFrame(f);else quietoYa();};viaje=requestAnimationFrame(f);};
  /* solo se reproduce el video que está a la vista */
  const ojo=new IntersectionObserver(l=>l.forEach(e=>{const v=e.target;if(e.isIntersecting&&!quieto)v.play().catch(()=>{});else v.pause();}),{root:tira,threshold:.4});tira.querySelectorAll('video').forEach(v=>{v.muted=true;ojo.observe(v);});
  const prox=()=>items.find(e=>e.offsetLeft>tira.scrollLeft+6),ant=()=>items.filter(e=>e.offsetLeft<tira.scrollLeft-6).pop();
  const cerca=()=>items.reduce((b,e)=>Math.abs(e.offsetLeft-tira.scrollLeft)<Math.abs(b.offsetLeft-tira.scrollLeft)?e:b);
  paso=d=>{parar();d<0?ir(ant()):fin()?cambiar(sig):ir(prox());};
  const pinta=()=>{const j=items.indexOf(cerca());seg.forEach((e,q)=>e.classList.toggle('on',q<=j));fila.classList.toggle('lista',fin());};
  /* caben k fotos enteras y el resto es para la lámina final; si sobra muy poco, la lámina ocupa todo */
  const fila=tira.querySelector('.m-sig'),mide=()=>{const W=tira.clientWidth,p=items[0].getBoundingClientRect().width+(parseFloat(getComputedStyle(tira).columnGap)||0);let k=Math.min(N,Math.floor((W-200)/p));k=Math.max(0,k);const en=cerca();fila.style.setProperty('--sw',W-k*p+'px');if(!viaje&&tira.scrollLeft>0)tira.scrollLeft=en.offsetLeft;pinta();};
  new ResizeObserver(mide).observe(tira);
  tira.addEventListener('scroll',pinta,{passive:true});
  const izq=e=>{const r=tira.getBoundingClientRect();return e.clientX<r.left+r.width*.4;};
  /* tocar a la derecha avanza, a la izquierda regresa; con el mouse también se arrastra */
  let x0=null,s0=0,movido=false,alFinal=false,A,P;
  tira.addEventListener('pointerdown',e=>{parar();if(viaje)quietoYa();movido=false;if(e.pointerType==='mouse'&&e.button===0){x0=e.clientX;s0=tira.scrollLeft;alFinal=fin();A=ant();P=prox();}});
  tira.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;tira.classList.toggle('izq',izq(e));if(x0===null)return;const d=e.clientX-x0;if(!movido&&Math.abs(d)>6){movido=true;tira.setPointerCapture(e.pointerId);tira.classList.add('arr');}if(movido)tira.scrollLeft=Math.max(A?A.offsetLeft:0,Math.min(P?P.offsetLeft:s0,s0-d));});
  const suelta=e=>{if(x0===null)return;const d=e.clientX-x0;x0=null;if(!movido)return;if(alFinal&&d<-40&&e.type==='pointerup'){tira.classList.remove('arr');cambiar(sig);return;}ir((d<-40?P:d>40?A:null)||cerca());setTimeout(()=>tira.classList.remove('arr'),420);};
  tira.addEventListener('pointerup',suelta);tira.addEventListener('pointercancel',suelta);
  tira.addEventListener('click',e=>{if(movido){movido=false;return;}if(e.target.closest('.m-fin')){cerrar();return;}if(e.target.closest('.m-sig')){cambiar(sig);return;}paso(izq(e)?-1:1);});
  /* con el siguiente ministerio ya a la vista, seguir deslizando lo abre, igual que tocarlo */
  let dedo=null;tira.addEventListener('touchstart',e=>{const t=e.touches[0];dedo=e.touches.length===1&&fin()?{x:t.clientX,y:t.clientY}:null;},{passive:true});
  tira.addEventListener('touchend',e=>{if(!dedo)return;const t=e.changedTouches[0],dx=t.clientX-dedo.x,dy=t.clientY-dedo.y;dedo=null;if(dx<-45&&-dx>1.5*Math.abs(dy))cambiar(sig);},{passive:true});
  tira.addEventListener('touchcancel',()=>{dedo=null;},{passive:true});
  /* cada gesto de la rueda o del panel táctil avanza un solo paso, por largo que sea su impulso; una rueda que no para de girar sigue foto a foto */
  tira.addEventListener('wheel',e=>{e.preventDefault();if(frena)return;parar();const d=(Math.abs(e.deltaX)>=Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode===1?33:1);
    if(nuevo){gesto=true;tramo=0;enFin=fin();}else if(!gesto&&Math.abs(d)>=50&&e.timeStamp-gira>700){gesto=true;tramo=0;enFin=false;}
    if(!gesto)return;tramo+=d;if(Math.abs(tramo)<=30)return;gesto=false;gira=e.timeStamp;
    if(tramo>0&&enFin){frena=true;cambiar(sig);}else ir(tramo>0?prox():ant());},{passive:false});
  dlg.querySelector('.m-x').onclick=cerrar;
  if(!dlg.open){const p=puertas[i].getBoundingClientRect();dlg.showModal();if(!quieto)dlg.animate([{clipPath:recorte({top:p.top,left:p.left,right:p.right,bottom:p.bottom,radio:14},dlg.getBoundingClientRect())},{clipPath:PLENO}],{duration:700,easing:EASE});document.documentElement.style.overflow='hidden';if(!(history.state&&history.state.min))history.pushState({min:1},'');}
  tira.scrollLeft=0;mide();tira.focus({preventScroll:true});entrar(desde);
  /* las fotos pasan solas hasta la última; cualquier gesto las detiene */
  if(!quieto)reloj=setInterval(()=>{const p=prox();!p||fin()||items.indexOf(p)>=N?parar():ir(p);},4500);}
/* el botón o gesto de "atrás" cierra el ministerio y deja la página donde estaba */
if(history.state&&history.state.min)history.replaceState(null,'');
addEventListener('popstate',cerrar);
dlg.addEventListener('cancel',e=>{if(e.cancelable){e.preventDefault();cerrar();}});
dlg.addEventListener('close',()=>{parar();dlg.querySelectorAll('video').forEach(v=>v.pause());document.documentElement.style.overflow='';puertas[actual].focus({preventScroll:true});if(history.state&&history.state.min)history.back();});
dlg.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();paso(d);}else if(e.key==='Backspace'){e.preventDefault();cerrar();}});
/* deslizar hacia abajo también lo cierra */
let ty=0,tx=0;dlg.addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY;},{passive:true});
dlg.addEventListener('touchend',e=>{const t=e.changedTouches[0],dy=t.clientY-ty,q=dlg.querySelector('.m-txt');if(dy>90&&dy>2*Math.abs(t.clientX-tx)&&q.scrollTop<=0)cerrar();},{passive:true});
}
