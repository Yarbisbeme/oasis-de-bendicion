import type { CSSProperties } from 'react';
import type { Ministerio } from '@/contenido/tipos';
import { Titulo } from './Palabras';

export function Ministerios({ ministerios }: { ministerios: Ministerio[] }) {
  return (
    <>
      <section className="band" id="ministerios">
        <div className="wrap">
          <div className="mins-head">
            <div><Titulo texto="Dios puede usarte" /></div>
            <p className="lead">Cinco ministerios donde servir. Entra y conoce a los que ya lo hacen.</p>
          </div>
          <div className="puertas" id="mins">
            {ministerios.map((m, i) => (
              <button
                key={m.nombre}
                type="button"
                className={`puerta c-${m.color}${i ? '' : ' on'}`}
                style={{ '--i': i, '--x': m.encuadre.x, '--y': m.encuadre.y } as CSSProperties}
                data-i={i}
                aria-haspopup="dialog"
              >
                <img loading="lazy" decoding="async" src={m.medios[0].src} alt="" />
                <span className="nm" aria-hidden="true">{m.nombre}</span>
                <span className="ab">
                  <strong>{m.nombre}</strong>
                  <span className="t">{m.resumen ?? m.descripcion}</span>
                  <span className="v">Ver fotos <span aria-hidden="true">→</span></span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
      <dialog className="min" id="minDlg" data-lenis-prevent="" aria-labelledby="minTitle" />
    </>
  );
}
