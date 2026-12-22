'use client';

import { useEffect, useState } from 'react';

/** "Volver al panel" desde la vista previa. Avisa al tocarlo, porque el panel tarda en llegar. */
export function VolverPanel() {
  const [yendo, setYendo] = useState(false);
  useEffect(() => {
    if (!yendo) return;
    const soltar = () => setYendo(false), reloj = setTimeout(soltar, 20000);
    addEventListener('pageshow', soltar);
    return () => { clearTimeout(reloj); removeEventListener('pageshow', soltar); };
  }, [yendo]);
  return (
    <form method="post" action="/panel/vista/salir" onSubmit={() => setYendo(true)}>
      <button disabled={yendo} aria-busy={yendo}>{yendo ? 'Volviendo…' : 'Volver al panel'}</button>
    </form>
  );
}
