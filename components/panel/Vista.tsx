'use client';

import { useEffect, useRef, useState } from 'react';
import { Inicio } from '@/components/Inicio';
import { NuestraFe } from '@/components/NuestraFe';
import { vigentes } from '@/contenido/actividades';
import type { Zona } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';

/** Lo que el panel le manda a la vista. busca: lo que se está escribiendo, para enseñar esa parte. */
export type Aviso = { tipo: 'vista'; contenido?: Contenido; parte?: Zona; busca?: string };
const limpio = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** La web con lo que hay en el panel en este momento, aunque no se haya guardado. Vive dentro de un marco (VistaPrevia). */
export function Vista({ inicial, pagina }: { inicial: Contenido; pagina: 'inicio' | 'fe' }) {
  const [c, setC] = useState(inicial), [parte, setParte] = useState<Zona>(pagina === 'fe' ? 'fe' : 'muro'), [busca, setBusca] = useState('');
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // los textos que en la web entran con movimiento aquí ya están puestos
    document.documentElement.classList.remove('fx');
    const oir = (e: MessageEvent<Aviso>) => {
      if (e.origin !== location.origin || e.source !== parent || e.data?.tipo !== 'vista') return;
      if (e.data.contenido) setC(e.data.contenido);
      if (e.data.parte) { setParte(e.data.parte); setBusca(''); scrollTo(0, 0); }
      if (e.data.busca !== undefined) setBusca(e.data.busca);
    };
    addEventListener('message', oir);
    parent.postMessage({ tipo: 'vista-lista' }, location.origin);
    return () => removeEventListener('message', oir);
  }, []);
  // sobre la portada el menú va transparente, como en la web
  useEffect(() => { raiz.current?.querySelector('nav')?.classList.toggle('over', parte === 'muro' || parte === 'fe'); }, [parte, c]);
  useEffect(() => {
    const b = limpio(busca);
    if (b.length < 2 || !raiz.current) return;
    let mejor: Element | null = null, largo = Infinity;
    for (const e of raiz.current.querySelectorAll('main *, footer *, nav *')) {
      const t = limpio(e.textContent ?? '');
      if (t.length < largo && t.includes(b) && e.getClientRects().length) { mejor = e; largo = t.length; }
    }
    if (!mejor) return;
    // el ministerio que se cambia se abre
    const puerta = mejor.closest('.puerta');
    if (puerta) raiz.current.querySelectorAll('.puerta').forEach((p) => p.classList.toggle('on', p === puerta));
    const r = mejor.getBoundingClientRect();
    // scrollIntoView movería también la página del panel, que está fuera del marco
    if (r.top < 0 || r.bottom > innerHeight) scrollTo(0, scrollY + r.top - Math.max(0, (innerHeight - r.height) / 2));
  }, [busca, c, parte]);
  if (parte === 'actividades' && !vigentes(c.actividades).length) return <p className="vista-nada">Sin actividades por delante, esta parte no sale en la web.</p>;
  return <div ref={raiz} className="vista" data-parte={parte} inert>{pagina === 'fe' ? <NuestraFe contenido={c} /> : <Inicio contenido={c} />}</div>;
}
