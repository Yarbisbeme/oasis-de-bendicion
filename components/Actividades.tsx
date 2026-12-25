'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { claveDe, cuando, detalle, diasDelCalendario, hoy, MESES, meses as mesesDe, partes, tocaMes, verDesde, vigentes } from '@/contenido/actividades';
import type { Actividad } from '@/contenido/tipos';
import { CalendarioMes } from './CalendarioMes';
import { FotoWeb } from './FotoWeb';

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const flecha = (d: string) => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const icono = <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 4.5h12v10.5H3zM3 8h12M6.5 2.5v3.5M11.5 2.5v3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>;
/** Hasta dónde de la tira se pone el comienzo de la actividad, y dónde se mira para saber qué mes se ve. */
const PUNTO = 0.3;

/**
 * Un calendario que se recorre con un carrusel. La tira de días va desde el mes de hoy hasta un año después y se desliza
 * aunque no haya actividades: el mes grande es el que se ve en ella. El botón Calendario abre el mes entero.
 * Llegan ya filtradas por el servidor, con el día en que se hizo la página.
 */
export function Actividades({ actividades, rotulo, verso, cita, dia: diaPagina }: { actividades: Actividad[]; rotulo: string; verso: string; cita: string; dia: string }) {
  const [lista, setLista] = useState(actividades);
  const [dia, setDia] = useState(diaPagina);
  const [sel, setSel] = useState(0);
  const ms = useMemo(() => mesesDe(lista, dia), [lista, dia]);
  const dias = useMemo(() => diasDelCalendario(lista, ms, dia), [lista, ms, dia]);
  const [mes, setMes] = useState(() => claveDe(lista[0] ? verDesde(lista[0], ms) : dia));
  const [abierto, setAbierto] = useState(false);
  const pista = useRef<HTMLUListElement>(null), tira = useRef<HTMLDivElement>(null);
  const arrastre = useRef<number | null>(null), destino = useRef<number | null>(null);
  /** Mientras la tira se mueve sola, el mes grande no va cambiando por los meses que cruza: salta una vez, al de destino. */
  const guiada = useRef(0);
  const mano = useRef<{ x: number; left: number; movio: boolean } | null>(null);

  // la página puede estar guardada desde antes de medianoche: lo que ya terminó se esconde aquí y «hoy» se corrige
  useEffect(() => {
    const d = hoy();
    if (d !== diaPagina) setDia(d);
    const quedan = vigentes(actividades, d);
    if (quedan.length === actividades.length) return;
    setLista(quedan);
    if (!quedan.length) document.querySelectorAll('nav a[href$="#actividades"]').forEach((a) => a.closest('li')?.remove());
  }, [actividades, diaPagina]);

  const a = lista[Math.min(sel, lista.length - 1)];
  // para Métricas: qué actividad se está viendo
  useEffect(() => { if (a) dispatchEvent(new CustomEvent('actividad', { detail: a.nombre })); }, [a]);

  const llevarTira = useCallback((f: string, suave: boolean, alInicio = false) => {
    const t = tira.current, li = t?.querySelector<HTMLElement>(`[data-f="${f}"]`);
    if (!t || !li) return;
    const pad = parseFloat(getComputedStyle(t.firstElementChild as HTMLElement).paddingLeft) || 0;
    const left = alInicio ? li.offsetLeft - pad : li.offsetLeft - t.clientWidth * PUNTO;
    const va = suave && !quieto() && Math.abs(t.scrollLeft - left) > 2;
    guiada.current = va ? Date.now() + 1200 : 0;
    t.scrollTo({ left, behavior: va ? 'smooth' : 'auto' });
  }, []);

  // al cambiar de actividad, la tira va a su comienzo y el mes grande cambia una sola vez
  const primera = useRef(true);
  useLayoutEffect(() => {
    if (!a) return;
    const f = verDesde(a, ms);
    setMes(claveDe(f));
    llevarTira(f, !primera.current);
    primera.current = false;
    // la tira depende solo de la actividad; los meses cambian con ella
  }, [a, llevarTira]);

  const ir = useCallback((i: number) => {
    const el = pista.current, n = Math.max(0, Math.min(lista.length - 1, i)), li = el?.children[n] as HTMLElement | undefined;
    setSel(n);
    // mientras se desliza sola, no se cuenta como si alguien la moviera
    destino.current = n;
    if (el && li) el.scrollTo({ left: li.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft), behavior: quieto() ? 'auto' : 'smooth' });
  }, [lista.length]);

  /** Ir a una actividad aunque ya sea la elegida: si la tira se movió, vuelve a ella. */
  const mostrar = useCallback((i: number) => {
    const x = lista[i];
    if (i !== sel || !x) { ir(i); return; }
    const f = verDesde(x, ms);
    setMes(claveDe(f));
    llevarTira(f, true);
  }, [ir, lista, llevarTira, ms, sel]);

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

  // el mes grande es el que se ve en la tira
  const cuadro = useRef(0);
  const alMoverTira = () => {
    if (guiada.current > Date.now()) return;
    cancelAnimationFrame(cuadro.current);
    cuadro.current = requestAnimationFrame(() => {
      const t = tira.current, ul = t?.firstElementChild as HTMLElement | null;
      const c0 = ul?.children[0] as HTMLElement | undefined, c1 = ul?.children[1] as HTMLElement | undefined;
      if (!t || !c0 || !c1) return;
      const paso = c1.offsetLeft - c0.offsetLeft, j = Math.round((t.scrollLeft + t.clientWidth * PUNTO - c0.offsetLeft) / paso);
      const c = dias[Math.max(0, Math.min(dias.length - 1, j))];
      if (c && c.clave !== mes) setMes(c.clave);
    });
  };
  const finTira = () => { guiada.current = 0; alMoverTira(); };

  // con ratón, la tira también se arrastra
  const tiraAbajo = (e: PointerEvent<HTMLDivElement>) => { if (e.pointerType === 'mouse' && tira.current) mano.current = { x: e.clientX, left: tira.current.scrollLeft, movio: false }; };
  const tiraMueve = (e: PointerEvent<HTMLDivElement>) => {
    const m = mano.current, t = tira.current;
    if (!m || !t) return;
    const dx = e.clientX - m.x;
    if (!m.movio && Math.abs(dx) > 5) { m.movio = true; t.setPointerCapture(e.pointerId); t.classList.add('arrastra'); }
    if (m.movio) { guiada.current = 0; t.scrollLeft = m.left - dx; }
  };
  const tiraSuelta = () => {
    const m = mano.current;
    mano.current = null;
    tira.current?.classList.remove('arrastra');
    // si se arrastró, el clic que viene al soltar no elige un día
    if (m?.movio) addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true });
  };

  if (!a) return null;
  const varias = lista.length > 1;
  const M = ms.find((m) => m.clave === mes) ?? ms[0];
  const libre = !!M && !lista.some((x) => tocaMes(x, M));
  // la próxima después de ese mes; si no hay, se vuelve a la última
  let proxima = M ? lista.findIndex((x) => x.inicio > M.hasta) : -1;
  const ultima = proxima < 0;
  if (ultima) proxima = lista.length - 1;
  const mesUltima = MESES[partes(verDesde(lista[proxima] ?? a, ms))[1]];

  const abajo = (e: PointerEvent) => { destino.current = null; if (e.pointerType === 'mouse') arrastre.current = e.clientX; };
  const arriba = (e: PointerEvent) => {
    if (arrastre.current === null) return;
    const dx = e.clientX - arrastre.current;
    arrastre.current = null;
    if (dx < -40) ir(sel + 1); else if (dx > 40) ir(sel - 1);
  };

  // desde la hoja: primero se cierra, luego el carrusel va a la actividad
  const elegirDelCalendario = (i: number) => {
    setAbierto(false);
    setTimeout(() => mostrar(i), quieto() ? 0 : 280);
  };

  return (
    <section className={`band actividades${varias ? '' : ' sola'}${verso ? '' : ' sin-verso'}`} id="actividades" aria-labelledby="act-rotulo" data-actividad={a?.nombre}>
      <div className="wrap">
        <div className="act-cabeza">
          <h2 className="act-rotulo" id="act-rotulo">{rotulo}</h2>
          <button type="button" className="act-abrir" aria-haspopup="dialog" onClick={() => setAbierto(true)}>{icono}<span>Calendario</span></button>
          <p className="act-mes" aria-live="polite">
            <span key={mes} className="act-mes-nombre">{M?.nombre}</span>
            <span className="act-anio">{M?.anio}</span>
          </p>
          {verso && <p className="act-verso">{verso} {cita && <span>{cita}</span>}</p>}
        </div>

        <div className="act-tira" ref={tira} onScroll={alMoverTira} onScrollEnd={finTira}
          onPointerDown={tiraAbajo} onPointerMove={tiraMueve} onPointerUp={tiraSuelta} onPointerCancel={tiraSuelta}>
          <ul>
            {dias.map((c) => {
              const x = c.i >= 0 ? lista[c.i] : undefined;
              const clase = [c.i === sel ? 'actual' : x ? 'otra' : '', c.nuevoMes ? 'mes' : '', c.pasado ? 'pasado' : '', c.esHoy ? 'hoy' : ''].filter(Boolean).join(' ');
              return (
                <li key={c.fecha} data-f={c.fecha} className={clase || undefined}>
                  {x
                    ? <button type="button" aria-label={`${cuando({ inicio: c.fecha })}, ${x.nombre}`} onClick={() => mostrar(c.i)}><b>{c.n}</b><span>{c.letra}</span><i /></button>
                    : <span aria-hidden="true"><b>{c.n}</b><span>{c.letra}</span><i /></span>}
                </li>
              );
            })}
          </ul>
        </div>

        <p className="act-nota" aria-live="polite">
          {libre && M && (
            <>
              {M.nombre} no tiene actividades.{' '}
              <button type="button" className="act-enlace" onClick={() => mostrar(proxima)}>{ultima ? `Volver a ${mesUltima}` : 'Ver la próxima'}</button>
            </>
          )}
        </p>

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

      <CalendarioMes abierto={abierto} cerrar={() => setAbierto(false)} elegir={elegirDelCalendario} meses={ms} dias={dias} lista={lista} sel={sel} desde={mes} />
    </section>
  );
}
