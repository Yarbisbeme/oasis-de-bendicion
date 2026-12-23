'use client';

import { useEffect, useState } from 'react';
import type { Aviso } from '@/servidor/avisos';
import { cuando } from './cuando';
import { Muda } from './Suave';
import './avisos.css';

type Props = { partes: string; aviso: Aviso | null; nuevo: boolean; ocupado: boolean; alPulsar: () => void };

/** Este navegador ya enseñó la explicación. */
const VISTO = 'oasis-editor-avisar';
const leer = () => { try { return localStorage.getItem(VISTO); } catch { return null; } };
const anotar = (v: string) => { try { localStorage.setItem(VISTO, v); } catch { /* sin almacenamiento, sale otra vez al recargar */ } };

/**
 * Lo que ve un editor donde un administrador tiene el botón de publicar. La explicación sale sola la primera vez,
 * y cuando un administrador quitó su aviso sin publicar; después queda un botón pequeño y «?» para leerla otra vez.
 */
export function Avisar({ partes, aviso, nuevo, ocupado, alPulsar }: Props) {
  const espera = aviso && !aviso.atendido, listo = espera && !nuevo;
  const quitado = aviso?.atendido && !aviso.publicado ? aviso.creado : '';
  const [abierta, setAbierta] = useState(false);

  useEffect(() => { const v = leer(); setAbierta(v === null || (!!quitado && v !== quitado)); }, [quitado]);

  const cerrar = () => { anotar(quitado || leer() || 'si'); setAbierta(false); };
  const avisar = () => { cerrar(); alPulsar(); };
  const boton = espera ? 'Avisar otra vez' : 'Avisar al administrador';
  const modo = ocupado ? 'avisando' : listo ? 'avisado' : abierta ? 'abierta' : 'corto';

  return (
    <Muda modo={modo} clase="avisar-caja">
      {ocupado ? <button type="button" className="avisar-boton" disabled aria-busy="true">Avisando…</button>
        : listo ? <p className="avisado" role="status" title={`Avisaste ${cuando(aviso.creado)}. Tus cambios saldrán en la web cuando los publique.`}>Administrador avisado</p>
        : abierta ? (
          <section className="avisar" aria-label="Publicar los cambios">
            <div role="status">
              <b>Estos cambios todavía no están en la web</b>
              <p>{quitado ? 'Un administrador quitó tu último aviso sin publicar. Habla con él antes de avisar otra vez.'
                : 'Se guardan solos. Como editor los preparas, pero solo un administrador puede publicarlos.'}</p>
              <small>Sin publicar: {partes}</small>
            </div>
            <div className="avisar-acciones">
              <button type="button" className="boton fuerte" onClick={avisar}>{boton}</button>
              <button type="button" className="texto" onClick={cerrar}>Entendido</button>
            </div>
          </section>
        ) : (
          <div className="avisar-corto" role="group" aria-label="Cambios sin publicar">
            <button type="button" className="avisar-boton" title={`Sin publicar: ${partes}`} onClick={avisar}>{boton}</button>
            <button type="button" className="avisar-duda" aria-label="Por qué no puedo publicar" onClick={() => setAbierta(true)}>?</button>
          </div>
        )}
    </Muda>
  );
}
