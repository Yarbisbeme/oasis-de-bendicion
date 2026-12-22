'use client';

import { Puerta } from '@/components/panel/Puerta';

export default function ErrorPanel({ retry }: { retry: () => void }) {
  return (
    <Puerta
      titulo={<>Algo no <em>respondió</em></>}
      intro="La web sigue funcionando para todos. Inténtalo otra vez en un momento; si sigue igual, puede que la base de datos esté en pausa."
      pie={<a className="volver" href="/">← Volver a la web</a>}
    >
      <div className="acciones">
        <button type="button" className="boton fuerte" onClick={() => retry()}>Intentar otra vez</button>
        <button type="button" className="boton" onClick={() => location.reload()}>Volver a cargar</button>
      </div>
    </Puerta>
  );
}
