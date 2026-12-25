'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useId } from 'react';

/** Quién: al elegir, la lista se queda solo con lo de esa persona. */
export function FiltroPersona({ gente, actual }: { gente: { id: string; nombre: string }[]; actual: string }) {
  const id = useId(), router = useRouter(), ruta = usePathname(), params = useSearchParams();
  const elegir = (quien: string) => {
    const p = new URLSearchParams(params);
    p.delete('antes');
    if (quien) p.set('quien', quien); else p.delete('quien');
    router.replace(`${ruta}?${p}`, { scroll: false });
  };
  return (
    <div className="filtro-persona">
      <label htmlFor={id} className="oculto">Persona</label>
      <select id={id} value={actual} onChange={(e) => elegir(e.target.value)}>
        <option value="">Todo el equipo</option>
        {gente.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
      </select>
    </div>
  );
}
