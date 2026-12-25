'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { cuando, huecosAntes, partes, MESES, tocaMes, type DiaCal, type Mes } from '@/contenido/actividades';
import { hora } from '@/contenido/horario';
import type { Actividad } from '@/contenido/tipos';
import { FotoWeb } from './FotoWeb';

/* El calendario de la iglesia: una hoja que sube desde abajo en el celular y una ventana en el centro en computadora.
   Arriba los meses, debajo el mes entero (siempre seis semanas, para que la hoja no cambie de alto) y la lista de sus actividades.
   Se cierra con la X, tocando fuera, con Escape, con «atrás» o deslizándola hacia abajo. Deslizar el mes a los lados pasa de mes. */

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const enGrande = () => matchMedia('(min-width:760px)').matches;
const EASE = 'cubic-bezier(.2,.7,.1,1)';
const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

type Props = {
  abierto: boolean;
  cerrar: () => void;
  elegir: (i: number) => void;
  meses: Mes[];
  dias: DiaCal[];
  lista: Actividad[];
  sel: number;
  /** El mes que se ve en la tira al abrir. */
  desde: string;
};

export function CalendarioMes({ abierto, cerrar, elegir, meses, dias, lista, sel, desde }: Props) {
  const dlg = useRef<HTMLDialogElement>(null), pestanas = useRef<HTMLDivElement>(null), cuerpo = useRef<HTMLDivElement>(null);
  const [hoja, setHoja] = useState(desde);
  const [paso, setPaso] = useState<1 | -1 | 0>(0);
  const ultimo = useRef(cerrar);
  useEffect(() => { ultimo.current = cerrar; });

  // abrir y cerrar con movimiento: la hoja sube y baja, la ventana aparece y se va
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    const grande = enGrande(), fuera = grande ? { opacity: 0, transform: 'scale(.97)' } : { transform: 'translateY(100%)' }, dentro = grande ? { opacity: 1, transform: 'none' } : { transform: 'none' };
    if (abierto && !d.open) {
      setHoja(desde);
      setPaso(0);
      // sin la barra de desplazamiento la página se correría a un lado: se deja su hueco
      const barra = innerWidth - document.documentElement.clientWidth;
      d.showModal();
      document.documentElement.style.overflow = 'hidden';
      if (barra > 0) document.documentElement.style.paddingRight = `${barra}px`;
      if (!history.state?.actCal) history.pushState({ ...history.state, actCal: 1 }, '');
      if (!quieto()) {
        d.animate([fuera, dentro], { duration: grande ? 260 : 360, easing: EASE });
        d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, pseudoElement: '::backdrop' });
      }
    } else if (!abierto && d.open) {
      if (quieto()) { d.close(); return; }
      const desdeAhi = d.style.translate ? { transform: `translateY(${d.style.translate.split(' ')[1] ?? '0px'})` } : dentro;
      d.style.translate = '';
      d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, pseudoElement: '::backdrop', fill: 'forwards' });
      d.animate([desdeAhi, fuera], { duration: grande ? 200 : 280, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished.then(() => {
        d.close();
        d.getAnimations({ subtree: false }).forEach((a) => a.cancel());
      }, () => d.close());
    }
  }, [abierto, desde]);

  // «atrás» cierra la hoja en vez de salir de la página; al cerrar por otro lado se quita esa entrada del historial
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    const atras = () => { if (d.open) ultimo.current(); };
    const alCerrar = () => { document.documentElement.style.overflow = ''; document.documentElement.style.paddingRight = ''; if (history.state?.actCal) history.back(); };
    const cancelar = (e: Event) => { e.preventDefault(); ultimo.current(); };
    addEventListener('popstate', atras);
    d.addEventListener('close', alCerrar);
    d.addEventListener('cancel', cancelar);
    return () => { removeEventListener('popstate', atras); d.removeEventListener('close', alCerrar); d.removeEventListener('cancel', cancelar); };
  }, []);

  // el mes elegido queda a la vista en la fila de meses
  useEffect(() => {
    const b = pestanas.current?.querySelector<HTMLElement>('[aria-selected="true"]'), fila = pestanas.current;
    if (!b || !fila) return;
    fila.scrollTo({ left: b.offsetLeft - (fila.clientWidth - b.offsetWidth) / 2, behavior: quieto() || !abierto ? 'auto' : 'smooth' });
  }, [hoja, abierto]);

  const k = Math.max(0, meses.findIndex((m) => m.clave === hoja)), M = meses[k];
  const irA = (n: number) => {
    const j = Math.max(0, Math.min(meses.length - 1, n));
    if (j === k) return;
    setPaso(j > k ? 1 : -1);
    setHoja(meses[j].clave);
  };

  // deslizar: hacia abajo desde arriba del todo cierra; a los lados sobre el mes, pasa de mes
  const toque = useRef<{ x: number; y: number; t: number; dy: number; lado: boolean | null; bajar: boolean } | null>(null);
  const gestos = {
    onTouchStart: (e: TouchEvent<HTMLDialogElement>) => {
      const t = e.target as Element, d = e.touches[0];
      toque.current = t.closest('.act-cal-meses') ? null : { x: d.clientX, y: d.clientY, t: Date.now(), dy: 0, lado: null, bajar: (cuerpo.current?.scrollTop ?? 0) <= 0 && !enGrande() };
    },
    onTouchMove: (e: TouchEvent<HTMLDialogElement>) => {
      const g = toque.current, d = e.touches[0];
      if (!g) return;
      const dx = d.clientX - g.x, dy = d.clientY - g.y;
      if (g.lado === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) g.lado = Math.abs(dx) > 1.4 * Math.abs(dy);
      if (g.lado !== false || !g.bajar) return;
      g.dy = Math.max(0, dy);
      e.currentTarget.style.translate = g.dy ? `0 ${g.dy}px` : '';
    },
    onTouchEnd: (e: TouchEvent<HTMLDialogElement>) => {
      const g = toque.current, el = e.currentTarget, d = e.changedTouches[0];
      toque.current = null;
      if (!g) return;
      const ms = Date.now() - g.t, dx = d.clientX - g.x;
      if (g.lado && (e.target as Element).closest('.act-cal-mes') && (Math.abs(dx) > 70 || (Math.abs(dx) > 40 && ms < 300))) { irA(k + (dx < 0 ? 1 : -1)); return; }
      if (g.dy > 90 || (g.dy > 36 && g.dy / ms > 0.5)) { cerrar(); return; }
      if (g.dy) el.animate([{ translate: el.style.translate }, { translate: '0 0' }], { duration: 220, easing: EASE });
      el.style.translate = '';
    },
  };

  const celdas = dias.filter((x) => x.clave === hoja), antes = M ? huecosAntes(M) : 0;
  const delMes = M ? lista.map((x, i) => ({ x, i })).filter(({ x }) => tocaMes(x, M)) : [];
  const despues = M ? meses.slice(k + 1).find((m) => lista.some((x) => tocaMes(x, m))) : undefined;
  const antesCon = M && !despues ? meses.slice(0, k).reverse().find((m) => lista.some((x) => tocaMes(x, m))) : undefined;
  const conActividad = new Set(meses.filter((m) => lista.some((x) => tocaMes(x, m))).map((m) => m.clave));

  return (
    <dialog ref={dlg} className="act-cal" aria-labelledby="act-cal-t" data-lenis-prevent="" {...gestos}>
      <div className="act-cal-cabeza">
        <h3 id="act-cal-t">Calendario de la iglesia</h3>
        <button type="button" className="act-cerrar" aria-label="Cerrar" onClick={cerrar}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="m4 4 10 10M14 4 4 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </div>

      <div className="act-cal-meses" ref={pestanas} role="tablist" aria-label="Meses">
        {meses.map((m, j) => (
          <button key={m.clave} type="button" role="tab" id={`act-cal-p${j}`} aria-controls="act-cal-mes" aria-selected={m.clave === hoja}
            className={conActividad.has(m.clave) ? 'hay' : undefined} onClick={() => irA(j)}>
            {m.nombre}{j === 0 || m.mes === 0 ? ` ${m.anio}` : ''}
          </button>
        ))}
      </div>

      <div className="act-cal-cuerpo" ref={cuerpo}>
        <div className="act-cal-mes" id="act-cal-mes" role="tabpanel" aria-labelledby={`act-cal-p${k}`}>
          <div className="act-cal-semana" aria-hidden="true">{SEMANA.map((d, j) => <span key={j}>{d}</span>)}</div>
          <div key={hoja} className={`act-cal-rejilla${paso ? (paso > 0 ? ' entra-der' : ' entra-izq') : ''}`}>
            {Array.from({ length: antes }, (_, j) => <span key={`h${j}`} />)}
            {celdas.map((c) => {
              const a = c.i >= 0 ? lista[c.i] : undefined;
              const clase = [c.i === sel ? 'actual' : a ? 'otra' : '', c.pasado ? 'pasado' : '', c.esHoy ? 'hoy' : ''].filter(Boolean).join(' ');
              return (
                <button key={c.fecha} type="button" className={clase || undefined} disabled={!a || c.pasado}
                  aria-label={`${cuando({ inicio: c.fecha })}${a ? `, ${a.nombre}` : ''}${c.esHoy ? ', hoy' : ''}`} onClick={() => a && elegir(c.i)}>
                  {c.n}<i />
                </button>
              );
            })}
            {Array.from({ length: Math.max(0, 42 - antes - celdas.length) }, (_, j) => <span key={`f${j}`} />)}
          </div>
        </div>

        {delMes.length > 0 ? (
          <ul className="act-cal-lista">
            {delMes.map(({ x, i }) => {
              const [, mi, di] = partes(x.inicio), otroMes = x.inicio < M.desde;
              return (
                <li key={`${x.nombre} ${x.inicio}`}>
                  <button type="button" onClick={() => elegir(i)} aria-current={i === sel ? 'true' : undefined}>
                    <span className="act-cal-num">{di}{otroMes && <small>{MESES[mi].slice(0, 3)}</small>}</span>
                    <span className="act-cal-que">
                      <b>{x.nombre}</b>
                      <span>{cap(cuando(x))}{x.minutos !== undefined ? `, ${hora(x.minutos)}` : ''}</span>
                    </span>
                    <FotoWeb foto={{ ...x.portada, alt: '' }} sizes="42px" perezosa />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          M && (
            <p className="act-cal-vacio">
              {M.nombre} no tiene actividades.{' '}
              {despues && <button type="button" className="act-enlace" onClick={() => irA(meses.indexOf(despues))}>Ir a {MESES[despues.mes]}</button>}
              {antesCon && <button type="button" className="act-enlace" onClick={() => irA(meses.indexOf(antesCon))}>Volver a {MESES[antesCon.mes]}</button>}
            </p>
          )
        )}
      </div>
    </dialog>
  );
}
