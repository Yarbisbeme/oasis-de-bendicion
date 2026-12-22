import{alCargar}from'./util';

/* El video es una foto más del muro: carga después y nunca detiene la portada. */
export function iniciarPortada(){
const v=document.getElementById('heroVid');if(!v)return;
alCargar(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches||(navigator.connection&&navigator.connection.saveData))return;v.muted=true;v.src=v.dataset.src;
  /* fuera de la vista, la portada descansa */
  const h=v.closest('.hero');new IntersectionObserver(([e])=>{h.classList.toggle('off',!e.isIntersecting);e.isIntersecting?v.play().catch(()=>{}):v.pause();}).observe(h);
  /* mientras se baja, el muro se queda quieto y viaja en una pieza con la página: dos movimientos a la vez se ven como temblor */
  let q;addEventListener('scroll',()=>{h.classList.add('quieta');clearTimeout(q);q=setTimeout(()=>h.classList.remove('quieta'),180);},{passive:true});});
}
