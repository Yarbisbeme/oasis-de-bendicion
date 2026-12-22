/* Efectos de la web (GSAP + ScrollTrigger + Lenis), después de biblia.js.
   - Scroll suave (Lenis) sincronizado con ScrollTrigger.
   - Títulos [data-split]: palabras que suben desde una máscara.
   - [data-reveal]: aparece subiendo. Fotos .shot: se revelan con un leve zoom.
   - [data-light]: la frase se ilumina palabra por palabra con el scroll.
   - [data-parallax]: la foto se desplaza más lento que la página.
   - Filas con data-img: una foto sigue al cursor.
   Con "reducir movimiento" todo queda visible y quieto. */
import{gsap}from'gsap';
import{ScrollTrigger}from'gsap/ScrollTrigger';
import Lenis from'lenis';
import{alCargar}from'./util';

export function iniciarScroll(){
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ok=!reduce;

/* menú en celular */
const nav=document.querySelector('nav');
if(nav){const b=nav.querySelector('.burger');
  const set=o=>{nav.classList.toggle('open',o);b.setAttribute('aria-expanded',o);};
  b.onclick=()=>set(!nav.classList.contains('open'));nav.querySelectorAll('ul a').forEach(a=>a.addEventListener('click',()=>set(false)));
  addEventListener('keydown',e=>{if(e.key==='Escape')set(false);});
  const top=document.querySelector('.hero,.fhero');
  if(top)new IntersectionObserver(([e])=>nav.classList.toggle('over',e.isIntersecting),{rootMargin:'-80px 0px 0px'}).observe(top);
  const sol=()=>nav.classList.toggle('solid',scrollY>16);addEventListener('scroll',sol,{passive:true});sol();}

if(ok){
  document.documentElement.classList.add('fx');window.fxListo=true;
  gsap.registerPlugin(ScrollTrigger);

  {const lenis=new Lenis({lerp:.11,smoothWheel:true});
    lenis.on('scroll',ScrollTrigger.update);gsap.ticker.add(t=>lenis.raf(t*1000));gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const t=document.querySelector(a.getAttribute('href'));if(t){e.preventDefault();lenis.scrollTo(t,{offset:-70});}}));}

  document.querySelectorAll('[data-split]').forEach(el=>{const w=el.querySelectorAll('.split-w>span');
    gsap.fromTo(w,{yPercent:105,y:0},{yPercent:0,y:0,duration:1.1,ease:'expo.out',stagger:.07,scrollTrigger:{trigger:el,start:'top 85%'}});});

  ScrollTrigger.batch('[data-reveal]',{start:'top 88%',once:true,
    onEnter:els=>gsap.to(els,{opacity:1,y:0,duration:1,ease:'power3.out',stagger:.1})});

  document.querySelectorAll('main .shot:not(.bg):not([data-parallax])').forEach(f=>{
    if(f.closest('.hz,dialog'))return;const img=f.querySelector('img');
    gsap.fromTo(f,{clipPath:'inset(14% 6% 14% 6% round 14px)'},{clipPath:'inset(0% 0% 0% 0% round 14px)',duration:1.3,ease:'expo.out',scrollTrigger:{trigger:f,start:'top 88%'}});
    gsap.fromTo(img,{scale:1.25},{scale:1,duration:1.6,ease:'expo.out',scrollTrigger:{trigger:f,start:'top 88%'}});});


  document.querySelectorAll(':not([hidden])>[data-light]').forEach(el=>gsap.to(el.querySelectorAll('.w'),{opacity:1,stagger:.1,ease:'none',
    scrollTrigger:{trigger:el,start:'top 75%',end:'bottom 45%',scrub:true}}));

  document.querySelectorAll('[data-parallax] img').forEach(img=>gsap.fromTo(img,{yPercent:-7},{yPercent:7,ease:'none',
    scrollTrigger:{trigger:img.parentElement,start:'top bottom',end:'bottom top',scrub:true}}));

  const g=document.querySelector('.giant');
  if(g)gsap.fromTo(g,{xPercent:6},{xPercent:0,ease:'none',scrollTrigger:{trigger:g,start:'top bottom',end:'bottom bottom',scrub:true}});

  /* foto que sigue al cursor sobre las filas de horarios */
  const peek=document.querySelector('.peek');
  if(peek&&matchMedia('(hover:hover)').matches){const pi=peek.querySelector('img');
    const qx=gsap.quickTo(peek,'x',{duration:.5,ease:'power3'}),qy=gsap.quickTo(peek,'y',{duration:.5,ease:'power3'});
    document.querySelectorAll('[data-img]').forEach(a=>{
      a.addEventListener('mouseenter',()=>{pi.src=a.dataset.img;peek.classList.add('on');});
      a.addEventListener('mouseleave',()=>peek.classList.remove('on'));
      a.addEventListener('mousemove',e=>{qx(e.clientX+24);qy(e.clientY-160);});});}

  /* el navegador coloca la página antes de que la galería y la Biblia reserven su espacio: al llegar con #sección, o al recargar
     o volver, se coloca de nuevo, salvo que el visitante ya se haya movido */
  let movio=false;['wheel','touchstart','keydown','pointerdown'].forEach(g=>addEventListener(g,()=>{movio=true;},{once:true,passive:true}));
  const clave='y:'+location.pathname,nueva=(performance.getEntriesByType('navigation')[0]||{}).type==='navigate';
  const seccion=nueva&&document.getElementById(decodeURIComponent(location.hash.slice(1))),y=nueva?0:+sessionStorage.getItem(clave);
  addEventListener('pagehide',()=>sessionStorage.setItem(clave,Math.round(scrollY)));
  const coloca=()=>{ScrollTrigger.refresh();if(movio)return;if(seccion)seccion.scrollIntoView({behavior:'instant'});else if(y)scrollTo({top:y,behavior:'instant'});};
  if(seccion||y)coloca();
  alCargar(coloca);
  /* las letras llegan sin detener la página: al cambiar se vuelven a medir las secciones */
  let rl;document.fonts.addEventListener('loadingdone',()=>{clearTimeout(rl);rl=setTimeout(()=>ScrollTrigger.refresh(),150);});
}
}
