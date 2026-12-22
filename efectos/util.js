/* Ejecuta fn cuando la página terminó de cargar, aunque ya haya terminado. */
export const alCargar=fn=>{if(document.readyState==='complete')fn();else addEventListener('load',()=>fn(),{once:true});};
