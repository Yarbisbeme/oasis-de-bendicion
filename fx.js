/* Efectos de la web (GSAP + ScrollTrigger + Lenis), después de bible.js.
   - Scroll suave (Lenis) sincronizado con ScrollTrigger.
   - Títulos [data-split]: palabras que suben desde una máscara.
   - [data-reveal]: aparece subiendo. Fotos .shot: se revelan con un leve zoom.
   - [data-light]: la frase se ilumina palabra por palabra con el scroll.
   - [data-parallax]: la foto se desplaza más lento que la página.
   - Filas con data-img: una foto sigue al cursor.
   Con "reducir movimiento" todo queda visible y quieto. */
{
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ok=window.gsap&&window.ScrollTrigger&&!reduce;

/* palabras envueltas (también sin efectos, para que el texto quede igual) */
function splitWords(el,cls){const walk=n=>{[...n.childNodes].forEach(c=>{
    if(c.nodeType===3){const f=document.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(t=>{
      if(!t)return;if(/^\s+$/.test(t)){f.append(t);return;}
      const o=document.createElement('span');o.className=cls;
      if(cls==='split-w'){const i=document.createElement('span');i.textContent=t;o.append(i);}else o.textContent=t;f.append(o);});c.replaceWith(f);}
    else if(c.nodeType===1)walk(c);});};walk(el);}
document.querySelectorAll('[data-split]').forEach(el=>splitWords(el,'split-w'));
document.querySelectorAll('[data-light]').forEach(el=>splitWords(el,'w'));

if(ok){
  document.documentElement.classList.add('fx');
  gsap.registerPlugin(ScrollTrigger);

  if(window.Lenis){const lenis=new Lenis({lerp:.11,smoothWheel:true});
    lenis.on('scroll',ScrollTrigger.update);gsap.ticker.add(t=>lenis.raf(t*1000));gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const t=document.querySelector(a.getAttribute('href'));if(t){e.preventDefault();lenis.scrollTo(t,{offset:-70});}}));}

  document.querySelectorAll('[data-split]').forEach(el=>{const w=el.querySelectorAll('.split-w>span');
    const hero=el.closest('.hero');
    gsap.fromTo(w,{yPercent:105,y:0},{yPercent:0,y:0,duration:1.1,ease:'expo.out',stagger:.07,delay:hero?.25:0,scrollTrigger:hero?null:{trigger:el,start:'top 85%'}});});

  ScrollTrigger.batch('[data-reveal]',{start:'top 88%',once:true,
    onEnter:els=>gsap.to(els,{opacity:1,y:0,duration:1,ease:'power3.out',stagger:.1})});

  document.querySelectorAll('main .shot:not(.bg):not(.card .shot):not([data-parallax])').forEach(f=>{
    if(f.closest('.hz,.track,dialog'))return;const img=f.querySelector('img');
    gsap.fromTo(f,{clipPath:'inset(14% 6% 14% 6% round 14px)'},{clipPath:'inset(0% 0% 0% 0% round 14px)',duration:1.3,ease:'expo.out',scrollTrigger:{trigger:f,start:'top 88%'}});
    gsap.fromTo(img,{scale:1.25},{scale:1,duration:1.6,ease:'expo.out',scrollTrigger:{trigger:f,start:'top 88%'}});});

  document.querySelectorAll('.track .card').forEach((c,i)=>gsap.from(c,{opacity:0,x:80,duration:1,ease:'power3.out',delay:i*.08,scrollTrigger:{trigger:'#mins',start:'top 85%'}}));

  document.querySelectorAll('[data-light]').forEach(el=>gsap.to(el.querySelectorAll('.w'),{opacity:1,stagger:.1,ease:'none',
    scrollTrigger:{trigger:el,start:'top 75%',end:'bottom 45%',scrub:true}}));

  document.querySelectorAll('[data-parallax] img').forEach(img=>gsap.fromTo(img,{yPercent:-7},{yPercent:7,ease:'none',
    scrollTrigger:{trigger:img.parentElement,start:'top bottom',end:'bottom top',scrub:true}}));

  const g=document.querySelector('.giant');
  if(g)gsap.fromTo(g,{xPercent:6},{xPercent:-2,ease:'none',scrollTrigger:{trigger:g,start:'top bottom',end:'bottom bottom',scrub:true}});

  /* foto que sigue al cursor sobre las filas de horarios */
  const peek=document.querySelector('.peek');
  if(peek&&matchMedia('(hover:hover)').matches){const pi=peek.querySelector('img');
    const qx=gsap.quickTo(peek,'x',{duration:.5,ease:'power3'}),qy=gsap.quickTo(peek,'y',{duration:.5,ease:'power3'});
    document.querySelectorAll('[data-img]').forEach(a=>{
      a.addEventListener('mouseenter',()=>{pi.src=a.dataset.img;peek.classList.add('on');});
      a.addEventListener('mouseleave',()=>peek.classList.remove('on'));
      a.addEventListener('mousemove',e=>{qx(e.clientX+24);qy(e.clientY-160);});});}

  addEventListener('load',()=>ScrollTrigger.refresh());
}
}
