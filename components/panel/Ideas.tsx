'use client';

import { useEffect, useState } from 'react';
import type { Diseno } from '@/contenido/diseno';
import { cargarFoto } from './lienzo';
import { Pieza } from './Pieza';

export type Idea = { d: Diseno; /** La foto liviana. */ chica: string | null };

/** Diseños ya armados con lo que dice la web. Se ven tal como quedarían y se abren en el editor con un toque. */
export function Ideas({ ideas, historia, logo, trabado, abrir }: { ideas: Idea[]; historia: boolean; logo: string; trabado: boolean; abrir: (d: Diseno) => void }) {
  return (
    <section aria-labelledby="ig-ideas">
      <h2 id="ig-ideas">Diseños listos</h2>
      <div className={historia ? 'ig-ideas historia' : 'ig-ideas'}>
        {ideas.map((i, n) => <UnaIdea key={n} {...i} historia={historia} logo={logo} trabado={trabado} abrir={() => abrir(i.d)} />)}
      </div>
    </section>
  );
}

function UnaIdea({ d, chica, historia, logo, trabado, abrir }: Idea & { historia: boolean; logo: string; trabado: boolean; abrir: () => void }) {
  const [foto, setFoto] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let vivo = true;
    // sin la foto igual se lee el texto
    if (chica) cargarFoto(chica).then((f) => vivo && setFoto(f), () => {});
    return () => { vivo = false; };
  }, [chica]);
  return <button type="button" disabled={trabado} aria-label={`Usar este diseño: ${d.titulo}`} onClick={abrir}><span aria-hidden="true" inert><Pieza d={d} historia={historia} foto={foto} logo={logo} /></span></button>;
}
