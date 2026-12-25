'use client';

import type { Cambio } from '@/contenido/registro';

/** Un campo de esta parte que no está como en la web: lo tuyo sin avisar, o lo que otra persona avisó y falta publicar. */
export type CambioAqui = { campo: string; tuyo: boolean; /** Lo avisaste tú y falta publicar. */ mio: boolean; quien: string; cuando?: string; que: string; cambios: Cambio[] };

const hora = new Intl.DateTimeFormat('es-DO', { timeStyle: 'short', timeZone: 'America/Santo_Domingo' });
const dia = new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long', timeZone: 'America/Santo_Domingo' });
const hoy = (d: Date) => dia.format(d) === dia.format(new Date());
const cuandoFue = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return hoy(d) ? `hoy a las ${hora.format(d)}` : `el ${dia.format(d)}`;
};

/**
 * Arriba de cada parte, lo que cambió en ella y quién lo hizo, con lo que dice la web al lado.
 * Lo tuyo se puede deshacer: vuelve a lo que tiene el equipo.
 */
export function CambiosAqui({ filas, deshacer }: { filas: CambioAqui[]; deshacer: (campo: string) => void }) {
  if (!filas.length) return null;
  return (
    <section className="cambios-aqui" aria-label="Cambios en esta parte">
      {filas.map((f) => (
        <div key={f.campo} className={f.tuyo ? 'cambio-aqui tuyo' : 'cambio-aqui'}>
          <p className="cambio-aqui-quien">
            <span>{f.tuyo ? <b>Cambiado por ti, sin avisar</b> : f.mio ? <>Lo cambiaste tú {cuandoFue(f.cuando)}</> : <><b>{f.quien.split(' ')[0]}</b> lo cambió {cuandoFue(f.cuando)}</>}<span className="cambio-aqui-que">{f.que}</span></span>
            {f.tuyo && <button type="button" className="texto" onClick={() => deshacer(f.campo)}>Deshacer</button>}
          </p>
          <dl>
            {f.cambios.slice(0, 3).map((x, i) => (
              <div key={i}>
                <dt>{x.que || (x.foto ? 'Foto' : 'Texto')}</dt>
                <dd>{x.foto ? (x.antes && x.despues ? 'Otra foto' : x.despues ? 'Foto nueva' : 'Foto quitada')
                  : <>{x.despues ?? 'Quitado'}{x.antes && <small>{f.tuyo ? 'Antes' : 'En la web'}: {x.antes}</small>}</>}</dd>
              </div>
            ))}
          </dl>
          {f.cambios.length > 3 && <small>Y {f.cambios.length - 3} cambios más.</small>}
        </div>
      ))}
    </section>
  );
}
