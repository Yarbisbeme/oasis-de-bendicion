'use client';

import { useTransition } from 'react';
import { Puerta } from '@/components/panel/Puerta';

export default function ErrorPanel({ retry }: { retry: () => void }) {
  const [espera, empezar] = useTransition();
  return (
    <Puerta titulo="El panel no cargó" intro="La web sigue funcionando para todos. Si vuelve a pasar, puede que la base de datos esté en pausa.">
      <div className="acciones">
        <button type="button" className="boton fuerte" disabled={espera} aria-busy={espera} onClick={() => empezar(() => retry())}>{espera ? 'Intentando…' : 'Intentar otra vez'}</button>
        <button type="button" className="texto" onClick={() => location.reload()}>Recargar la página</button>
      </div>
    </Puerta>
  );
}
