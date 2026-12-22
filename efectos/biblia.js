/* Coreografía de la Biblia 3D (GSAP ScrollTrigger), solo en la sección data-b="verse".
   La sección se fija: la Biblia sube, se abre, pasan sus páginas (texto real a dos columnas),
   la cámara se acerca a Mateo 28:18-20 hasta que se lee, y al final se cierra.
   El dibujo está en public/biblia/biblia3d.js y corre en un worker; aquí solo se le dice en qué punto va.
   Una sección con data-hz pasa sus paneles de lado al hacer scroll (solo escritorio). */
import{gsap}from'gsap';
import{ScrollTrigger}from'gsap/ScrollTrigger';
import{alCargar}from'./util';

export function iniciarBiblia(){
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const cl=v=>Math.min(1,Math.max(0,v)),sm=v=>{v=cl(v);return v*v*(3-2*v)};
const sec=document.querySelector('[data-b="verse"]');
let pin=null;

/* 1 · coreografía del scroll, en el orden de la página */
{
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ignoreMobileResize:true}); /* las barras del navegador móvil no recalculan nada */
  document.querySelectorAll('[data-b="verse"],[data-hz]').forEach(s=>{
    if(s===sec){if(window.WebGLRenderingContext)pin=ScrollTrigger.create({trigger:s,start:'top top',end:'+=260%',pin:true});}
    else if(!reduce)gsap.matchMedia().add('(min-width:760px)',()=>{ /* entra y sale sola si cambia el ancho */
      const tr=s.querySelector('.hz-track');s.classList.add('hz-on');
      gsap.to(tr,{x:()=>-(tr.scrollWidth-innerWidth),ease:'none',scrollTrigger:{trigger:s,start:'top top',pin:true,scrub:true,refreshPriority:1,end:()=>'+='+(tr.scrollWidth-innerWidth),invalidateOnRefresh:true}});
      return()=>s.classList.remove('hz-on');
    });
  });
}

/* 2 · el libro */
if(pin){
  const canvas=document.getElementById('bible'),titleEl=sec.querySelector('.v-top'),refEl=sec.querySelector('.v-ref');
  sec.classList.add('live');
  const fallo=e=>{sec.classList.remove('live');titleEl.style.cssText='';pin.kill(true);pin=null;ScrollTrigger.refresh();console.warn('Biblia 3D no disponible',e);};
  const medir=()=>{const s=sec.getBoundingClientRect().top,W=sec.clientWidth;return{W,H:sec.clientHeight,dpr:Math.min(devicePixelRatio,W<760?2:1.5),
    top:titleEl.getBoundingClientRect().bottom-s+18,bot:refEl.getBoundingClientRect().top-s-18,nav:document.querySelector('nav').offsetHeight};};
  let enviar=null;
  const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s);});
  const puedeWorker=()=>{try{return!!(window.Worker&&canvas.transferControlToOffscreen&&new OffscreenCanvas(1,1).getContext('webgl'));}catch{return false;}};
  async function preparar(){
    if(puedeWorker()){const w=new Worker('/biblia/biblia3d.js'),c=canvas.transferControlToOffscreen();
      w.onmessage=({data})=>{if(data.error){w.terminate();enviar=null;fallo(data.error);}};w.onerror=e=>{enviar=null;fallo(e.message);};
      w.postMessage({canvas:c,medidas:medir(),reduce},[c]);enviar=d=>w.postMessage(d);
    }else{await script('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js');await Promise.all([script('/biblia/biblia-texto.js'),script('/biblia/biblia3d.js'),
        ...['400 40px "EB Garamond"','italic 400 40px "EB Garamond"','600 40px "EB Garamond"'].map(f=>document.fonts.load(f).catch(()=>{}))]);
      const b=await window.crearBiblia(canvas,medir(),reduce);enviar=d=>{if(d.medidas)b.resize(d.medidas);if('pos'in d)b.mover(d.pos);};}
    enviar({medidas:medir()});antes='';mover();}

  let antes='';
  function mover(){if(!pin)return;const r=sec.getBoundingClientRect(),fuera=r.bottom<0||r.top>innerHeight,p=pin.progress;
    const pos=fuera?null:{e:sm(1-r.top/innerHeight),o:p<.04?0:p<.46?(p-.04)/.42:p<.86?1:1-sm((p-.86)/.14),z:p<.46?0:p<.62?sm((p-.46)/.16):p<.82?1:1-sm((p-.82)/.08)};
    const k=JSON.stringify(pos);if(k===antes)return;antes=k;if(enviar)enviar({pos});
    if(pos){const op=1-cl(pos.z*2.5);titleEl.style.opacity=op;titleEl.style.visibility=op?'':'hidden';refEl.classList.toggle('on',pos.z>.5);}}
  gsap.ticker.add(mover);
  /* sigue el tamaño real de la sección: ScrollTrigger la reajusta después del evento resize */
  new ResizeObserver(()=>{if(enviar)enviar({medidas:medir()});}).observe(sec);
  /* se prepara con el primer gesto del visitante, no al abrir: así la portada carga sin esperar por ella */
  const gestos=['scroll','pointerdown','pointermove','touchstart','keydown','wheel'];let pedida=false;
  const listo=()=>{if(pedida)return;pedida=true;gestos.forEach(g=>removeEventListener(g,listo));
    const va=()=>document.fonts.ready.then(preparar).catch(fallo);window.requestIdleCallback?requestIdleCallback(va,{timeout:600}):setTimeout(va,200);};
  const espera=()=>{if(scrollY>40)listo();else gestos.forEach(g=>addEventListener(g,listo,{passive:true}));};
  alCargar(espera);
}
}
