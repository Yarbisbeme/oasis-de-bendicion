'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { quitarAviso } from '@/app/(panel)/panel/acciones';
import { useBandeja } from './Bandeja';
import { cuando } from './cuando';
import { Suave } from './Suave';
import './avisos.css';

/** Los editores que esperan a que un administrador publique. Sale arriba de Contenido, donde se publica; en las demás páginas el aviso está en la lista de avisos. */
export function Avisos() {
  const ruta = usePathname(), { pendientes: avisos, sinPendiente, mirar } = useBandeja();
  const [vistos, setVistos] = useState(avisos), [quitando, setQuitando] = useState(0), [error, setError] = useState('');

  // los que ya no están se quedan en «vistos» para poder despedirse
  useEffect(() => { setVistos((v) => [...v.filter((a) => !avisos.some((x) => x.id === a.id)), ...avisos]); }, [avisos]);

  async function quitar(id: number) {
    setQuitando(id); setError('');
    const r = await quitarAviso(id).catch(() => ({ ok: false as const, error: 'No hay conexión. Inténtalo otra vez.' }));
    if (r.ok) { sinPendiente(id); mirar(); } else setError(r.error);
    setQuitando(0);
  }

  if (ruta !== '/panel') return null;
  return (
    <div className="avisos" role="status">
      {vistos.map((a) => (
        <Suave key={a.id}>{avisos.some((x) => x.id === a.id) && <div className="aviso-pub">
          <p><b>{a.nombre} terminó unos cambios y espera que los publiques.</b><span>{a.partes}, <time dateTime={a.creado} suppressHydrationWarning>{cuando(a.creado)}</time></span></p>
          <div>
            <span className="aviso-pista">Revísalos y publica con el botón + de abajo.</span>
            <button type="button" className="texto" disabled={!!quitando} aria-busy={quitando === a.id} onClick={() => quitar(a.id)}>{quitando === a.id ? 'Quitando…' : 'Quitar sin publicar'}</button>
          </div>
        </div>}</Suave>
      ))}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
