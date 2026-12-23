'use client';

import type { Aviso } from '@/servidor/avisos';
import { cuando } from './cuando';
import './avisos.css';

type Props = { partes: string; aviso: Aviso | null; nuevo: boolean; ocupado: boolean; alPulsar: () => void };

/** Lo que ve un editor donde un administrador tiene el botón de publicar: hasta dónde llega él y quién sigue. */
export function Avisar({ partes, aviso, nuevo, ocupado, alPulsar }: Props) {
  const espera = aviso && !aviso.atendido, listo = espera && !nuevo;
  return (
    <section className="avisar" aria-label="Publicar los cambios">
      <div role="status">
        {listo ? (
          <><b>Ya le avisaste al administrador</b><p>Tus cambios saldrán en la web cuando los publique.</p><small>Avisaste {cuando(aviso.creado)}</small></>
        ) : (
          <>
            <b>Estos cambios todavía no están en la web</b>
            <p>{aviso?.atendido && !aviso.publicado ? 'Un administrador quitó tu último aviso sin publicar. Habla con él antes de avisar otra vez.'
              : espera ? 'Cambiaste algo después de avisar. Puedes avisar otra vez.'
                : 'Se guardan solos. Como editor los preparas, pero solo un administrador puede publicarlos.'}</p>
            <small>Sin publicar: {partes}</small>
          </>
        )}
      </div>
      {!listo && <button type="button" className="boton fuerte" disabled={ocupado} aria-busy={ocupado} onClick={alPulsar}>{ocupado ? 'Avisando…' : espera ? 'Avisar otra vez' : 'Avisar al administrador'}</button>}
    </section>
  );
}
