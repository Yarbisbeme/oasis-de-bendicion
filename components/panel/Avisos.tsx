'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { quitarAviso } from '@/app/(panel)/panel/acciones';
import type { AvisoPendiente } from '@/servidor/avisos';
import { cuando } from './cuando';
import { Suave } from './Suave';
import './avisos.css';

const CADA = 60000;

/** Los editores que esperan a que un administrador publique. Sale en todas las páginas del panel y se actualiza solo. */
export function Avisos({ iniciales }: { iniciales: AvisoPendiente[] }) {
  const ruta = usePathname();
  const [avisos, setAvisos] = useState(iniciales), [vistos, setVistos] = useState(iniciales), [quitando, setQuitando] = useState(0), [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    const mirar = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch('/panel/avisos', { cache: 'no-store' });
        const lista: AvisoPendiente[] | null = r.ok ? await r.json() : null;
        // los que ya no están se quedan en «vistos» para poder despedirse
        if (vivo && lista) { setAvisos(lista); setVistos((v) => [...v.filter((a) => !lista.some((x) => x.id === a.id)), ...lista]); }
      } catch { /* sin conexión se queda lo que había */ }
    };
    const reloj = setInterval(mirar, CADA);
    addEventListener('avisos', mirar);
    document.addEventListener('visibilitychange', mirar);
    return () => { vivo = false; clearInterval(reloj); removeEventListener('avisos', mirar); document.removeEventListener('visibilitychange', mirar); };
  }, []);

  async function quitar(id: number) {
    setQuitando(id); setError('');
    const r = await quitarAviso(id).catch(() => ({ ok: false as const, error: 'No hay conexión. Inténtalo otra vez.' }));
    if (r.ok) setAvisos((v) => v.filter((a) => a.id !== id)); else setError(r.error);
    setQuitando(0);
  }

  return (
    <div className="avisos" role="status">
      {vistos.map((a) => (
        <Suave key={a.id}>{avisos.some((x) => x.id === a.id) && <div className="aviso-pub">
          <p><b>{a.nombre} terminó unos cambios y espera que los publiques.</b><span>{a.partes} · <time dateTime={a.creado} suppressHydrationWarning>{cuando(a.creado)}</time></span></p>
          <div>
            {ruta === '/panel' ? <span className="aviso-pista">Revísalos y publica con el botón + de abajo.</span> : <Link href="/panel" className="boton fuerte">Revisar cambios</Link>}
            <button type="button" className="texto" disabled={!!quitando} aria-busy={quitando === a.id} onClick={() => quitar(a.id)}>{quitando === a.id ? 'Quitando…' : 'Quitar sin publicar'}</button>
          </div>
        </div>}</Suave>
      ))}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
