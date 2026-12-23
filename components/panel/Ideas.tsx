'use client';

import type { Logos } from '@/contenido/logo';
import { tituloDe, type Hoja } from '@/contenido/plantillas';
import { Miniatura } from './Miniatura';

export type Idea = { hoja: Hoja; /** La foto liviana. */ chica: string | null };

/** Diseños ya armados con lo que dice la web. Se ven tal como quedarían y se abren en el editor con un toque. */
export function Ideas({ ideas, historia, logos, trabado, abrir }: { ideas: Idea[]; historia: boolean; logos: Logos; trabado: boolean; abrir: (h: Hoja) => void }) {
  return (
    <section aria-labelledby="ig-ideas">
      <h2 id="ig-ideas">Diseños listos</h2>
      <div className={historia ? 'ig-ideas historia' : 'ig-ideas'}>
        {ideas.map(({ hoja, chica }, n) => (
          <button key={n} type="button" disabled={trabado} aria-label={`Usar este diseño: ${tituloDe(hoja)}`} onClick={() => abrir(hoja)}>
            <Miniatura p={chica ? { ...hoja, capas: hoja.capas.map((c) => (c.tipo === 'foto' ? { ...c, src: chica } : c)) } : hoja} formato={historia ? 'historia' : 'post'} ancho={320} logos={logos} />
          </button>
        ))}
      </div>
    </section>
  );
}
