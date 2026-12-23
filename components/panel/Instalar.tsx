'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { APP } from '@/contenido/iglesia';
import { Suave } from './Suave';

type Pregunta = Event & { prompt: () => Promise<unknown> };
declare global { interface Window { instalable?: Pregunta | null } }

/** no: ya está instalada o este navegador no puede. directo: el navegador lo hace. Los demás se instalan a mano. */
export type Modo = 'no' | 'directo' | 'iphone' | 'mac' | 'android';
export function modo(): Modo {
  const n = navigator, ua = n.userAgent;
  if (matchMedia('(display-mode: standalone)').matches || (n as { standalone?: boolean }).standalone) return 'no';
  if (window.instalable) return 'directo';
  // el iPad se presenta como una Mac
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1)) return 'iphone';
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua)) return 'mac';
  return /Android/.test(ua) && /Firefox|SamsungBrowser/.test(ua) ? 'android' : 'no';
}
export const oir = (f: () => void) => { addEventListener('instalable', f); return () => removeEventListener('instalable', f); };

export const PASOS: Record<Exclude<Modo, 'no' | 'directo'>, string[]> = {
  iphone: ['Toca Compartir, el cuadrado con la flecha hacia arriba. Si no lo ves, está en los tres puntos', 'Baja y elige «Agregar a inicio»', 'Toca «Agregar»'],
  mac: ['Abre el menú Archivo, arriba en la pantalla', 'Elige «Agregar al Dock»', 'Pulsa «Agregar»'],
  android: ['Abre el menú del navegador', 'Elige «Instalar» o «Agregar a la pantalla de inicio»', 'Confirma'],
};

function Pasos({ pasos, cerrar }: { pasos: string[]; cerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="instalar-t" onCancel={(e) => { e.preventDefault(); cerrar(); }}>
      <h2 id="instalar-t">Instalar el panel</h2>
      <ol className="instalar-pasos">{pasos.map((p) => <li key={p}>{p}</li>)}</ol>
      <p>Queda como <b>{APP.corto}</b> y abre siempre aquí. La primera vez te pide entrar.</p>
      <div className="acciones"><button type="button" className="boton fuerte" onClick={cerrar}>Entendido</button></div>
    </dialog>
  );
}

/** La ventana del propio navegador. Cada aviso sirve una sola vez; si dice que no, el navegador manda otro más adelante. */
export async function instalarYa() {
  const p = window.instalable;
  window.instalable = null;
  await p?.prompt().catch(() => {});
  dispatchEvent(new Event('instalable'));
}

/** Solo se ve donde se puede instalar y todavía no lo está. */
export function Instalar({ clase }: { clase?: string }) {
  const cual = useSyncExternalStore(oir, modo, () => 'no' as Modo), [pasos, setPasos] = useState<string[] | null>(null);
  const pulsar = async () => {
    if (cual === 'no') return;
    if (cual !== 'directo') return setPasos(PASOS[cual]);
    await instalarYa();
  };
  if (cual === 'no') return null;
  return (
    <>
      <button type="button" className={clase} onClick={pulsar}>Instalar la app</button>
      {typeof document !== 'undefined' && createPortal(<Suave encima>{pasos && <Pasos pasos={pasos} cerrar={() => setPasos(null)} />}</Suave>, document.querySelector('.panel-app') ?? document.body)}
    </>
  );
}

/** Pone la pantalla «Sin conexión». Si falla, el panel funciona igual. */
export function SinConexion() {
  useEffect(() => { navigator.serviceWorker?.register('/panel-sw.js', { scope: APP.inicio, updateViaCache: 'none' }).catch(() => {}); }, []);
  return null;
}
