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

/* menú en celular */
const nav=document.querySelector('nav');
if(nav){const b=document.createElement('button');b.type='button';b.className='burger';b.setAttribute('aria-label','Menú');b.setAttribute('aria-expanded','false');nav.append(b);
  const set=o=>{nav.classList.toggle('open',o);b.setAttribute('aria-expanded',o);};
  b.onclick=()=>set(!nav.classList.contains('open'));nav.querySelectorAll('ul a').forEach(a=>a.addEventListener('click',()=>set(false)));
  addEventListener('keydown',e=>{if(e.key==='Escape')set(false);});
  const top=document.querySelector('.hero,.fhero');
  if(top)new IntersectionObserver(([e])=>nav.classList.toggle('over',e.isIntersecting),{rootMargin:'-80px 0px 0px'}).observe(top);
  const sol=()=>nav.classList.toggle('solid',scrollY>16);addEventListener('scroll',sol,{passive:true});sol();}

if(ok){
  document.documentElement.classList.add('fx');
  gsap.registerPlugin(ScrollTrigger);

  if(window.Lenis){const lenis=new Lenis({lerp:.11,smoothWheel:true});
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


  document.querySelectorAll('[data-light]').forEach(el=>gsap.to(el.querySelectorAll('.w'),{opacity:1,stagger:.1,ease:'none',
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

  addEventListener('load',()=>ScrollTrigger.refresh());
  /* las letras llegan sin detener la página: al cambiar se vuelven a medir las secciones */
  let rl;document.fonts.addEventListener('loadingdone',()=>{clearTimeout(rl);rl=setTimeout(()=>ScrollTrigger.refresh(),150);});
}
}
