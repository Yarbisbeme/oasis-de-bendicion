'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Lo mismo que --paso en fluido.css. */
const PASO = 220;
const alPintar = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Lo que aparece y se va sin saltos: abre su sitio poco a poco y, al irse, se queda el momento que tarda en cerrarse.
 * Con «encima» no ocupa sitio (ventanas y paneles): solo avisa con .se-va para que se despidan.
 */
export function Suave({ children, encima = false }: { children: ReactNode; encima?: boolean }) {
  const hay = !!children, [queda, setQueda] = useState(hay);
  const ultimo = useRef<ReactNode>(null), caja = useRef<HTMLDivElement>(null);

  useEffect(() => { if (children) ultimo.current = children; });
  useEffect(() => {
    if (hay) { setQueda(true); return; }
    const t = setTimeout(() => setQueda(false), PASO);
    return () => clearTimeout(t);
  }, [hay]);
  // el espacio entre bloques también se abre y se cierra
  alPintar(() => {
    const e = caja.current;
    if (e?.parentElement && !encima) e.style.setProperty('--hueco', `${parseFloat(getComputedStyle(e.parentElement).rowGap) || 0}px`);
  }, [hay, queda, encima]);

  if (!hay && !queda) return null;
  return <div ref={caja} className={`suave${encima ? ' encima' : ''}${hay ? '' : ' se-va'}`} inert={!hay}>{hay ? children : ultimo.current}</div>;
}

/**
 * Una caja que cambia de contenido sin cortes: lo de antes se desvanece mientras entra lo nuevo,
 * y la caja va de un tamaño al otro. Cada «modo» es un contenido distinto.
 */
export function Muda({ modo, clase, children }: { modo: string; clase: string; children: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null), capa = useRef<HTMLDivElement>(null), antes = useRef({ modo, children });
  const [sale, setSale] = useState<{ modo: string; children: ReactNode } | null>(null), [visto, setVisto] = useState(modo);
  const [medida, setMedida] = useState<{ width: number; height: number }>();

  if (visto !== modo) { setVisto(modo); setSale(antes.current); }
  useEffect(() => { antes.current = { modo, children }; });
  useEffect(() => {
    if (!sale) return;
    const t = setTimeout(() => setSale(null), PASO);
    return () => clearTimeout(t);
  }, [sale]);
  alPintar(() => {
    const e = capa.current;
    if (!e) return;
    const medir = () => setMedida((m) => (m?.width === e.offsetWidth && m.height === e.offsetHeight ? m : { width: e.offsetWidth, height: e.offsetHeight }));
    medir();
    const o = new ResizeObserver(medir);
    o.observe(e);
    return () => o.disconnect();
  }, [modo]);

  return (
    <div ref={caja} className={`muda ${clase}`} data-modo={modo} style={medida}>
      {sale && sale.modo !== modo && <div key={`sale-${sale.modo}`} className="muda-capa sale" inert aria-hidden="true">{sale.children}</div>}
      <div key={modo} ref={capa} className={sale ? 'muda-capa entra' : 'muda-capa'}>{children}</div>
    </div>
  );
}
