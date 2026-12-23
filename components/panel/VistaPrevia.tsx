'use client';

import { useEffect, useRef, useState } from 'react';
import type { Zona } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';
import { Suave } from './Suave';
import type { Aviso } from './Vista';

/** Las pantallas en que se enseña: una computadora corriente y un celular. */
const PANTALLAS = [{ id: 'computadora', nombre: 'Computadora', ancho: 1440, alto: 900 }, { id: 'celular', nombre: 'Celular', ancho: 390, alto: 844 }] as const;
const CLAVE = 'vista-previa';

/** La web de verdad, con lo que se está escribiendo. No es una copia: son sus mismas páginas y estilos, dibujadas con el borrador. */
export function VistaPrevia({ c, zona }: { c: Contenido; zona: Zona }) {
  const [abierta, setAbierta] = useState(false), [medida, setMedida] = useState({ ancho: 0, alto: 0, celular: false });
  const caja = useRef<HTMLDivElement>(null), marcos = useRef<(HTMLIFrameElement | null)[]>([]), ultimo = useRef({ c, zona });
  ultimo.current = { c, zona };
  const pagina = zona === 'fe' ? '/panel/vista/fe' : '/panel/vista';
  const mandar = (a: Omit<Aviso, 'tipo'>) => marcos.current.forEach((m) => m?.contentWindow?.postMessage({ tipo: 'vista', ...a } satisfies Aviso, location.origin));

  // en el celular la pantalla es para escribir: se abre cuando se pide
  useEffect(() => {
    let antes: string | null = null;
    try { antes = localStorage.getItem(CLAVE); } catch { /* sin memoria: lo de siempre */ }
    setAbierta(antes ? antes === 'si' : matchMedia('(min-width:900px)').matches);
  }, []);
  const alternar = () => { setAbierta(!abierta); try { localStorage.setItem(CLAVE, abierta ? 'no' : 'si'); } catch { /* no se recuerda */ } };

  useEffect(() => {
    const e = caja.current;
    if (!e || !abierta) return;
    const medir = () => setMedida({ ancho: e.clientWidth, alto: innerHeight, celular: innerWidth < 900 });
    medir();
    const o = new ResizeObserver(medir);
    o.observe(e); addEventListener('resize', medir);
    return () => { o.disconnect(); removeEventListener('resize', medir); };
  }, [abierta, zona]);

  // cada marco avisa cuando está listo y recibe lo último
  useEffect(() => {
    const oir = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.tipo !== 'vista-lista') return;
      const m = marcos.current.find((x) => x?.contentWindow === e.source);
      m?.contentWindow?.postMessage({ tipo: 'vista', contenido: ultimo.current.c, parte: ultimo.current.zona } satisfies Aviso, location.origin);
    };
    addEventListener('message', oir);
    return () => removeEventListener('message', oir);
  }, []);
  useEffect(() => { mandar({ parte: zona }); }, [zona]);
  useEffect(() => { mandar({ contenido: c }); }, [c]);
  // lo que se está escribiendo se busca en la vista y se enseña
  useEffect(() => {
    const ver = (e: Event) => { const t = e.target; if ((t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && t.type === 'text')) && t.closest('#zona')) mandar({ busca: t.value }); };
    document.addEventListener('focusin', ver); document.addEventListener('input', ver);
    return () => { document.removeEventListener('focusin', ver); document.removeEventListener('input', ver); };
  }, []);

  // esa parte se ve en Google y en WhatsApp, no en la web
  if (zona === 'google') return null;
  // con el asistente al lado queda menos ancho, pero la vista no puede empujar fuera lo que se edita
  const angosta = medida.ancho < 480, van = PANTALLAS.filter((p) => !angosta || p.id === 'celular'), AIRE = 16;
  const alto = Math.max(200, Math.min(angosta && medida.celular ? 560 : medida.alto * 0.38, (medida.ancho - AIRE * (van.length - 1)) / van.reduce((s, p) => s + p.ancho / p.alto, 0)));
  return (
    <div className={abierta ? 'previa abierta' : 'previa'}>
      <div className="previa-cabeza">
        <button type="button" id="previa-abrir" className="texto" aria-expanded={abierta} onClick={alternar}>{abierta ? 'Ocultar la vista' : 'Ver cómo queda en la web'}</button>
        <a className="texto" href={pagina} target="_blank" rel="noopener">Abrirla completa <span aria-hidden="true">↗</span></a>
      </div>
      <Suave>{abierta && (
        <div ref={caja} className="previa-pantallas">
          {medida.ancho > 0 && van.map((p, i) => {
            const k = alto / p.alto;
            return (
              <figure key={`${p.id}${pagina}`}>
                <div style={{ width: p.ancho * k, height: alto }}>
                  <iframe ref={(e) => { marcos.current[i] = e; }} id={`previa-${p.id}`} title={`Así se ve en ${p.id === 'celular' ? 'un celular' : 'una computadora'}`} src={`${pagina}?marco`} tabIndex={-1} style={{ width: p.ancho, height: p.alto, transform: `scale(${k})` }} />
                </div>
                <figcaption>{p.nombre}</figcaption>
              </figure>
            );
          })}
        </div>
      )}</Suave>
    </div>
  );
}
