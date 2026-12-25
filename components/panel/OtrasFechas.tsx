'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';

/** «Otras fechas» va en la misma fila de los períodos: abre un cuadro con dos días y lleva a esas fechas. */
export function OtrasFechas({ desde, hasta, hoy, activa }: { desde: string; hasta: string; hoy: string; activa: boolean }) {
  const dlg = useRef<HTMLDialogElement>(null), router = useRouter();
  const [a, setA] = useState(desde), [b, setB] = useState(hasta), [error, setError] = useState('');
  const [yendo, ir] = useTransition();
  const ver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!a || !b) return setError('Elige los dos días.');
    if (a > b) return setError('El primer día va antes del último.');
    setError('');
    dlg.current?.close();
    ir(() => router.push(`/panel/metricas?desde=${a}&hasta=${b}`, { scroll: false }));
  };
  return (
    <>
      <button type="button" aria-current={activa ? 'page' : undefined} aria-haspopup="dialog" onClick={() => dlg.current?.showModal()}>
        Otras fechas<span className={yendo ? 'llegando si' : 'llegando'} aria-hidden="true" />
      </button>
      <dialog ref={dlg} className="dialogo fechas" aria-labelledby="fechas-titulo" onClick={(e) => { if (e.target === dlg.current) dlg.current.close(); }}>
        <form onSubmit={ver} noValidate>
          <h2 id="fechas-titulo">Otras fechas</h2>
          <p>Por ejemplo, la semana de una campaña o de una actividad.</p>
          <div className="dos-fechas">
            <label className="campo"><b>Desde</b><input type="date" value={a} max={hoy} onChange={(e) => { setA(e.target.value); setError(''); }} aria-describedby="fechas-error" /></label>
            <label className="campo"><b>Hasta</b><input type="date" value={b} max={hoy} onChange={(e) => { setB(e.target.value); setError(''); }} aria-describedby="fechas-error" /></label>
          </div>
          <p id="fechas-error" className="error" aria-live="polite">{error}</p>
          <div className="acciones">
            <button type="button" className="boton" onClick={() => dlg.current?.close()}>Cancelar</button>
            <button type="submit" className="boton fuerte">Ver esas fechas</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
