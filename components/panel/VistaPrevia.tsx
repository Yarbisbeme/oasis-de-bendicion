'use client';

import { useEffect, useRef, useState } from 'react';
import type { Zona } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';
import { EN_CELULAR, useAlLado } from './AlLado';
import { Suave } from './Suave';
import type { Aviso } from './Vista';

/** Las pantallas en que se enseña: un celular y una computadora corriente. */
const PANTALLAS = [{ id: 'celular', nombre: 'Celular', ancho: 390, alto: 844 }, { id: 'computadora', nombre: 'Computadora', ancho: 1440, alto: 900 }] as const;
const CLAVE = 'vista-al-lado';

/** El botón que la abre y la cierra. Se recuerda en este navegador. */
export function AbrirVista() {
  const { cual, poner } = useAlLado(), abierta = cual === 'vista';
  const alternar = () => { poner(abierta ? null : 'vista'); try { localStorage.setItem(CLAVE, abierta ? 'no' : 'si'); } catch { /* no se recuerda */ } };
  return <button type="button" id="previa-abrir" className="texto" aria-expanded={abierta} onClick={alternar}>Vista previa</button>;
}

/** La web de verdad, con lo que se está escribiendo, al lado de lo que se edita. No es una copia: son sus mismas páginas y estilos, dibujadas con el borrador. */
export function VistaPrevia({ c, zona }: { c: Contenido; zona: Zona }) {
  const { cual, poner } = useAlLado(), abierta = cual === 'vista';
  // solo se abre sola donde la página le hace sitio; en lo demás taparía lo que se edita
  useEffect(() => {
    try { if (localStorage.getItem(CLAVE) === 'si' && matchMedia('(min-width:1200px)').matches) poner('vista'); } catch { /* sin memoria: cerrada */ }
  }, [poner]);
  return <Suave encima>{abierta && <Panel c={c} zona={zona} cerrar={() => { poner(null); try { localStorage.setItem(CLAVE, 'no'); } catch { /* no se recuerda */ } }} />}</Suave>;
}

function Panel({ c, zona, cerrar }: { c: Contenido; zona: Zona; cerrar: () => void }) {
  const [medida, setMedida] = useState({ ancho: 0, alto: 0 }), [pantalla, setPantalla] = useState<(typeof PANTALLAS)[number]['id']>('celular');
  const caja = useRef<HTMLDivElement>(null), marcos = useRef<(HTMLIFrameElement | null)[]>([]), ultimo = useRef({ c, zona }), alCerrar = useRef(cerrar);
  ultimo.current = { c, zona }; alCerrar.current = cerrar;
  const pagina = zona === 'fe' ? '/panel/vista/fe' : '/panel/vista';
  const mandar = (a: Omit<Aviso, 'tipo'>) => marcos.current.forEach((m) => m?.contentWindow?.postMessage({ tipo: 'vista', ...a } satisfies Aviso, location.origin));

  useEffect(() => {
    const e = caja.current;
    if (!e) return;
    const medir = () => setMedida({ ancho: e.clientWidth, alto: e.clientHeight });
    medir();
    const o = new ResizeObserver(medir);
    o.observe(e);
    return () => o.disconnect();
  }, []);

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
  // lo que se está escribiendo se busca en la vista y se enseña; en el celular la hoja se quita para dejar escribir
  useEffect(() => {
    const ver = (e: Event) => {
      const t = e.target;
      if (!((t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && t.type === 'text')) && t.closest('#zona'))) return;
      if (matchMedia(EN_CELULAR).matches) alCerrar.current(); else mandar({ busca: t.value });
    };
    document.addEventListener('focusin', ver); document.addEventListener('input', ver);
    return () => { document.removeEventListener('focusin', ver); document.removeEventListener('input', ver); };
  }, []);

  const enWeb = zona !== 'google';
  return (
    <aside className="lado previa" aria-label="Vista previa" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); document.getElementById('previa-abrir')?.focus(); } }}>
      <header>
        <h2>Vista previa</h2>
        <a href={pagina} target="_blank" rel="noopener">Abrir completa <span aria-hidden="true">↗</span></a>
        <button type="button" onClick={cerrar}>Cerrar</button>
      </header>
      <div className="pestanas" role="group" aria-label="Pantalla">
        {PANTALLAS.map((p) => <button key={p.id} type="button" aria-pressed={pantalla === p.id} onClick={() => setPantalla(p.id)}>{p.nombre}</button>)}
      </div>
      <div ref={caja} className="previa-pantallas">
        {!enWeb && <p className="nota">Esta parte se ve en Google y en WhatsApp, no en la web.</p>}
        {enWeb && medida.ancho > 0 && PANTALLAS.map((p, i) => {
          const k = Math.min(medida.ancho / p.ancho, medida.alto / p.alto);
          return (
            <div key={`${p.id}${pagina}`} className={pantalla === p.id ? 'previa-marco' : 'previa-marco otra'} inert={pantalla !== p.id} style={{ width: p.ancho * k, height: p.alto * k }}>
              <iframe ref={(e) => { marcos.current[i] = e; }} id={`previa-${p.id}`} title={`Así se ve en ${p.id === 'celular' ? 'un celular' : 'una computadora'}`} src={`${pagina}?marco`} tabIndex={-1} style={{ width: p.ancho, height: p.alto, transform: `scale(${k})` }} />
            </div>
          );
        })}
      </div>
    </aside>
  );
}
