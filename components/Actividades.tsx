'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { cuando, detalle, hoy, mesDe, tira, vigentes } from '@/contenido/actividades';
import type { Actividad } from '@/contenido/tipos';
import { FotoWeb } from './FotoWeb';

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const flecha = (d: string) => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Un calendario que se recorre con un carrusel: el mes y la tira de días cambian con la actividad. Llegan ya filtradas por el servidor. */
export function Actividades({ actividades, rotulo, verso, cita }: { actividades: Actividad[]; rotulo: string; verso: string; cita: string }) {
  const [lista, setLista] = useState(actividades);
  const [sel, setSel] = useState(0);
  const pista = useRef<HTMLUListElement>(null), marco = useRef<HTMLDivElement>(null), dias = useRef<HTMLUListElement>(null);
  const arrastre = useRef<number | null>(null), destino = useRef<number | null>(null);

  // la página puede estar guardada desde antes de medianoche: lo que ya terminó se esconde aquí
  useEffect(() => {
    const quedan = vigentes(actividades, hoy());
    if (quedan.length === actividades.length) return;
    setLista(quedan);
    if (!quedan.length) document.querySelectorAll('nav a[href$="#actividades"]').forEach((a) => a.closest('li')?.remove());
  }, [actividades]);

  const a = lista[Math.min(sel, lista.length - 1)];

  const ir = useCallback((i: number) => {
    const el = pista.current, n = Math.max(0, Math.min(lista.length - 1, i)), li = el?.children[n] as HTMLElement | undefined;
    setSel(n);
    // mientras se desliza sola, no se cuenta como si alguien la moviera
    destino.current = n;
    if (el && li) el.scrollTo({ left: li.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft), behavior: quieto() ? 'auto' : 'smooth' });
  }, [lista.length]);

  const alDeslizar = () => {
    const el = pista.current;
    if (!el) return;
    const pad = parseFloat(getComputedStyle(el).paddingLeft);
    let cerca = 0, menor = Infinity;
    [...el.children].forEach((li, i) => { const d = Math.abs((li as HTMLElement).offsetLeft - pad - el.scrollLeft); if (d < menor) { menor = d; cerca = i; } });
    if (destino.current !== null) { if (cerca === destino.current) destino.current = null; return; }
    if (cerca !== sel) setSel(cerca);
  };
  const soltar = () => { destino.current = null; };

  // la tira se corre para que la actividad quede a la vista, sin dejar hueco al final
  const centrar = useCallback(() => {
    const t = dias.current, m = marco.current;
    if (!t || !m) return;
    const primera = t.querySelector<HTMLElement>('[data-actual]');
    const sobra = t.scrollWidth - m.clientWidth;
    const x = sobra > 0 && primera ? Math.min(sobra, Math.max(0, primera.offsetLeft - m.clientWidth * 0.3)) : 0;
    t.style.transform = x ? `translateX(${-x}px)` : '';
  }, []);
  useLayoutEffect(centrar, [centrar, a]);
  useEffect(() => { addEventListener('resize', centrar); return () => removeEventListener('resize', centrar); }, [centrar]);

  if (!a) return null;
  const celdas = tira(a, lista), varias = lista.length > 1;
  const titulo = mesDe(a);

  const abajo = (e: PointerEvent) => { destino.current = null; if (e.pointerType === 'mouse') arrastre.current = e.clientX; };
  const arriba = (e: PointerEvent) => {
    if (arrastre.current === null) return;
    const dx = e.clientX - arrastre.current;
    arrastre.current = null;
    if (dx < -40) ir(sel + 1); else if (dx > 40) ir(sel - 1);
  };

  return (
    <section className={`band actividades${varias ? '' : ' sola'}`} id="actividades" aria-labelledby="act-mes">
      <div className="wrap">
        <div className="act-cabeza">
          <div className="act-titulo">
            <p className="act-rotulo">{rotulo}</p>
            <h2 id="act-mes" aria-live="polite" style={{ '--n': titulo.length } as CSSProperties}>{titulo}</h2>
          </div>
          {verso && <p className="act-verso">{verso} {cita && <span>{cita}</span>}</p>}
        </div>

        <div className="act-dias" ref={marco} aria-hidden="true">
          <ul ref={dias}>
            {celdas.map((c, i) => (
              <li key={c.fecha} className={`${c.tipo}${c.nuevoMes ? ' mes' : ''}`} data-actual={c.tipo === 'actual' && celdas[i - 1]?.tipo !== 'actual' ? '' : undefined}>
                <b>{c.n}</b><span>{c.letra}</span>
              </li>
            ))}
          </ul>
        </div>

        <ul className="act-pista" ref={pista} onScroll={alDeslizar} onPointerDown={abajo} onPointerUp={arriba} onTouchStart={soltar} onWheel={soltar} onPointerCancel={() => { arrastre.current = null; }}>
          {lista.map((x, i) => (
            <li key={`${x.nombre} ${x.inicio}`} className={i === sel ? 'on' : undefined}>
              <figure onClick={() => { if (i !== sel) ir(i); }}><FotoWeb foto={x.portada} sizes="(max-width:759px) 78vw, 440px" perezosa /></figure>
              <div className="act-txt">
                {detalle(x) && <p className="act-detalle">{detalle(x)}</p>}
                <h3>{x.nombre}</h3>
                <p className="sr">{cuando(x)}</p>
                <p className="act-desc">{x.descripcion}</p>
              </div>
            </li>
          ))}
        </ul>

        {varias && (
          <div className="act-control">
            <div className="act-barras" role="group" aria-label="Actividades">
              {lista.map((x, i) => (
                <button key={`${x.nombre} ${x.inicio}`} type="button" aria-label={`Ver ${x.nombre}`} aria-current={i === sel ? 'true' : undefined} onClick={() => ir(i)}><i /></button>
              ))}
            </div>
            <div className="act-flechas">
              <button type="button" aria-label="Actividad anterior" disabled={sel === 0} onClick={() => ir(sel - 1)}>{flecha('M11 3 5 9l6 6')}</button>
              <button type="button" aria-label="Actividad siguiente" disabled={sel === lista.length - 1} onClick={() => ir(sel + 1)}>{flecha('m7 3 6 6-6 6')}</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
