'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { tira } from '@/contenido/actividades';
import type { Actividad } from '@/contenido/tipos';

/** La tira de días del mes, con los de la actividad en azul y los de las otras en dorado. La usan la web y el panel. */
export function Dias({ a, lista }: { a: Actividad; lista: Actividad[] }) {
  const marco = useRef<HTMLDivElement>(null), dias = useRef<HTMLUListElement>(null);
  const celdas = tira(a, lista);
  // la tira se corre para que la actividad quede a la vista, sin dejar hueco al final
  const centrar = useCallback(() => {
    const t = dias.current, m = marco.current;
    if (!t || !m) return;
    const primera = t.querySelector<HTMLElement>('[data-actual]');
    const sobra = t.scrollWidth - m.clientWidth;
    const x = sobra > 0 && primera ? Math.min(sobra, Math.max(0, primera.offsetLeft - m.clientWidth * 0.3)) : 0;
    t.style.transform = x ? `translateX(${-x}px)` : '';
  }, []);
  useLayoutEffect(centrar, [centrar, a.inicio, a.fin]);
  useEffect(() => { addEventListener('resize', centrar); return () => removeEventListener('resize', centrar); }, [centrar]);
  return (
    <div className="act-dias" ref={marco} aria-hidden="true">
      <ul ref={dias}>
        {celdas.map((c, i) => (
          <li key={c.fecha} className={`${c.tipo}${c.nuevoMes ? ' mes' : ''}`} data-actual={c.tipo === 'actual' && celdas[i - 1]?.tipo !== 'actual' ? '' : undefined}>
            <b>{c.n}</b><span>{c.letra}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
