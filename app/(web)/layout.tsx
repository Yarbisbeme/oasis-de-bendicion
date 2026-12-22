import type { ReactNode } from 'react';
import { draftMode } from 'next/headers';
import { BarraVista } from '@/components/BarraVista';
import { Contador } from '@/components/Contador';
import './site.css';

/* Antes de React:
   - .fx prepara los textos que se revelan, para que no aparezcan y desaparezcan. Si los efectos no llegan a cargar, se quita y todo queda visible.
   - una imagen que falla por mala conexión se vuelve a pedir hasta tres veces. */
const PREVIO = `{const r=document.documentElement;
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){r.classList.add('fx');setTimeout(()=>{if(!window.fxListo)r.classList.remove('fx');},6000);}
addEventListener('error',e=>{const i=e.target;if(i.tagName!=='IMG'||!i.getAttribute('src'))return;const n=+(i.dataset.r||0);if(n>2)return;
i.removeAttribute('srcset');i.dataset.r=n+1;setTimeout(()=>{i.src=i.getAttribute('src').replace(/[?&]r=\\d+$/,'')+'?r='+(n+1);},1200*(n+1));},true);}`;

export default async function WebLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: PREVIO }} />
      {children}
      {(await draftMode()).isEnabled ? <BarraVista /> : <Contador />}
    </>
  );
}
