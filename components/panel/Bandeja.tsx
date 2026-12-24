'use client';

import Link from 'next/link';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { marcarLeidos } from '@/app/(panel)/panel/acciones';
import { accion, esFuera, pideAlgo, urgente, type Notificacion } from '@/contenido/avisos';
import type { AvisoPendiente } from '@/servidor/avisos';
import type { Bandeja as DatosBandeja } from '@/servidor/notificaciones';
import { Cabeza, Vacio } from './Cabeza';
import { cuando } from './cuando';
import { marcarPaso } from './paso';
import { useTelefono } from './telefono';
import './avisos.css';

const CADA = 60000, CORTA = 6;

type Valor = {
  /** null: los avisos todavía no están instalados en la base. */
  bandeja: DatosBandeja | null;
  /** Los editores que esperan, solo para un administrador. */
  pendientes: AvisoPendiente[];
  mirar: () => void;
  marcar: (ids?: number[]) => void;
  sinPendiente: (id: number) => void;
  /** La clave pública de los avisos al teléfono. null: falta ponerla en Vercel. */
  clave: string | null;
};
const Contexto = createContext<Valor | null>(null);
export const useBandeja = () => use(Contexto)!;

/** Los avisos de quien tiene el panel abierto. Se ponen al día cada minuto, al volver a la pestaña y cuando llega uno al teléfono. */
export function Bandeja({ inicial, pendientes: iniciales, clave, children }: { inicial: DatosBandeja | null; pendientes: AvisoPendiente[]; clave: string | null; children: ReactNode }) {
  const [bandeja, setBandeja] = useState(inicial), [pendientes, setPendientes] = useState(iniciales);
  // lo que se marcó y el servidor todavía no confirma: no vuelve a salir como nuevo
  const marcados = useRef(new Set<number>());

  const mirar = useCallback(async () => {
    if (document.hidden) return;
    try {
      const r = await fetch('/panel/avisos/datos', { cache: 'no-store' });
      const d: { pendientes: AvisoPendiente[]; bandeja: DatosBandeja | null } | null = r.ok ? await r.json() : null;
      if (!d) return;
      setPendientes(d.pendientes);
      const b = d.bandeja;
      if (b) for (const n of b.lista) if (n.leido) marcados.current.delete(n.id);
      // lo marcado aquí que el servidor todavía cuenta como nuevo
      const aqui = b ? b.lista.filter((n) => !n.leido && marcados.current.has(n.id)).length : 0;
      setBandeja(b && { lista: b.lista.map((n) => (marcados.current.has(n.id) ? { ...n, leido: true } : n)), nuevas: Math.max(0, b.nuevas - aqui) });
    } catch { /* sin conexión se queda lo que había */ }
  }, []);

  useEffect(() => {
    const reloj = setInterval(mirar, CADA);
    const delTelefono = (e: MessageEvent) => { if (e.data === 'avisos') mirar(); };
    addEventListener('avisos', mirar);
    document.addEventListener('visibilitychange', mirar);
    navigator.serviceWorker?.addEventListener('message', delTelefono);
    return () => { clearInterval(reloj); removeEventListener('avisos', mirar); document.removeEventListener('visibilitychange', mirar); navigator.serviceWorker?.removeEventListener('message', delTelefono); };
  }, [mirar]);

  // el número sobre el icono de la app instalada
  const nuevas = bandeja?.nuevas ?? 0;
  useEffect(() => {
    const n = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    (nuevas ? n.setAppBadge?.(nuevas) : n.clearAppBadge?.())?.catch(() => {});
  }, [nuevas]);

  const marcar = useCallback((ids?: number[]) => {
    setBandeja((b) => {
      if (!b) return b;
      const toca = b.lista.filter((n) => !n.leido && (!ids || ids.includes(n.id)));
      for (const n of toca) marcados.current.add(n.id);
      return { lista: b.lista.map((n) => (toca.includes(n) ? { ...n, leido: true } : n)), nuevas: ids ? Math.max(0, b.nuevas - toca.length) : 0 };
    });
    marcarLeidos(ids).catch(() => {});
  }, []);

  const sinPendiente = useCallback((id: number) => setPendientes((v) => v.filter((a) => a.id !== id)), []);
  const valor = useMemo(() => ({ bandeja, pendientes, mirar, marcar, sinPendiente, clave }), [bandeja, pendientes, mirar, marcar, sinPendiente, clave]);
  return <Contexto value={valor}>{children}</Contexto>;
}

function Aviso({ n, abrir }: { n: Notificacion; abrir: () => void }) {
  const fuera = esFuera(n.enlace), contenido = (
    <>
      <b>{n.titulo}</b>
      {n.texto && <span className="notif-texto">{n.texto}</span>}
      <time dateTime={n.creado} suppressHydrationWarning>{cuando(n.creado)}</time>
      {!n.leido && <span className={pideAlgo(n.tipo) ? 'notif-accion fuerte' : 'notif-accion'}>{accion(n)}{fuera && <span aria-hidden="true"> ↗</span>}</span>}
    </>
  );
  return (
    <li className={`notif${n.leido ? ' leido' : ''}${urgente(n.tipo) ? ' urgente' : ''}`}>
      {fuera ? <a href={n.enlace} target="_blank" rel="noopener" onClick={abrir}>{contenido}</a> : <Link href={n.enlace} onClick={abrir}>{contenido}</Link>}
    </li>
  );
}

/** La lista: en su pantalla con todos, y corta en la computadora al tocar «Avisos». alIr: se tocó algo que lleva a otra parte. */
export function ListaAvisos({ pantalla, alIr }: { pantalla?: boolean; alIr?: () => void }) {
  const { bandeja, marcar, clave } = useBandeja(), { estado } = useTelefono(clave);
  const [todos, setTodos] = useState(!!pantalla);
  if (!bandeja) return null;
  const { lista, nuevas } = bandeja;
  const visibles = todos ? lista : lista.filter((n, i) => !n.leido || i < CORTA).slice(0, Math.max(CORTA, nuevas));
  const abrir = (n: Notificacion) => () => { if (!n.leido) marcar([n.id]); if (!pantalla || !esFuera(n.enlace)) alIr?.(); };
  const ajustes = (
    <Link href="/panel/que-me-llega" className="avisos-ajustes" onClick={() => alIr?.()}>
      {estado === 'apagado' || estado === 'instalar' ? 'Recibir avisos en este aparato' : 'Qué me llega y cuándo'}<span aria-hidden="true">›</span>
    </Link>
  );
  return (
    <section className={pantalla ? 'lista-avisos en-pantalla' : 'lista-avisos'} aria-label="Avisos">
      <div className="avisos-cabeza">
        {pantalla ? <p role="status">{sinLeer(nuevas)}</p> : <h2>Avisos{nuevas > 0 && <span> {nuevas} {nuevas === 1 ? 'nuevo' : 'nuevos'}</span>}</h2>}
        {nuevas > 0 && <button type="button" className="texto" onClick={() => marcar()}>Marcar leídos</button>}
      </div>
      {/* en su pantalla va arriba: abajo quedaría detrás de toda la lista */}
      {pantalla && ajustes}
      {lista.length ? <ul>{visibles.map((n) => <Aviso key={n.id} n={n} abrir={abrir(n)} />)}</ul> : <p className="avisos-vacio">Nada por ahora. Aquí te llega lo que te toca saber del panel.</p>}
      {visibles.length < lista.length && <button type="button" className="texto avisos-mas" onClick={() => setTodos(true)}>Ver los anteriores</button>}
      {!pantalla && ajustes}
    </section>
  );
}

export const sinLeer = (n: number) => (n ? `${n} sin leer` : 'Todo leído');

/** La pantalla de los avisos: a la que lleva MIOB en el celular. */
export function PaginaAvisos() {
  const { bandeja } = useBandeja();
  return (
    <>
      <Cabeza titulo="Avisos" />
      {bandeja ? <ListaAvisos pantalla alIr={() => marcarPaso('adelante')} /> : <Vacio titulo="Los avisos no están instalados" texto="Falta crear sus tablas en la base de datos. Las instrucciones están en el README del proyecto." />}
    </>
  );
}

/** En la computadora: «Avisos» en la barra, con cuántos hay sin leer. */
export function AvisosBarra() {
  const { bandeja } = useBandeja(), caja = useRef<HTMLDetailsElement>(null);
  // tocar fuera la cierra, como el menú de la persona
  useEffect(() => {
    const fuera = (e: PointerEvent) => { if (caja.current?.open && !caja.current.contains(e.target as Node)) caja.current.open = false; };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, []);
  if (!bandeja) return null;
  const n = bandeja.nuevas;
  return (
    <details className="avisos-barra" ref={caja}>
      <summary aria-label={n ? `Avisos, ${n} sin leer` : 'Avisos'}>Avisos{n > 0 && <span className="insignia" aria-hidden="true">{n > 99 ? '99+' : n}</span>}</summary>
      <div><ListaAvisos alIr={() => { if (caja.current) caja.current.open = false; }} /></div>
    </details>
  );
}

/** El número sobre MIOB. */
export function Insignia() {
  const { bandeja } = useBandeja(), n = bandeja?.nuevas ?? 0;
  return n > 0 ? <span className="insignia" aria-hidden="true">{n > 99 ? '99+' : n}</span> : null;
}
