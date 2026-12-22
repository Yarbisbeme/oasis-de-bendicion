import type { CSSProperties } from 'react';
import { escalaNombre, esLargo, estiloColor } from '@/contenido/colores';
import type { Textos } from '@/contenido/textos';
import type { Ministerio } from '@/contenido/tipos';
import { Titulo } from './Palabras';

const CUANTOS = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho'];

export function Ministerios({ t, ministerios }: { t: Textos; ministerios: Ministerio[] }) {
  const cuantos = CUANTOS[ministerios.length] ?? String(ministerios.length);
  return (
    <>
      <section className="band" id="ministerios">
        <div className="wrap">
          <div className="mins-head">
            <div><Titulo texto={t.ministeriosTitulo} /></div>
            {t.ministeriosTexto && <p className="lead">{t.ministeriosTexto.split(/\{cantidad\}/i).reduce((a, b) => a + (/(^|[.!?…]\s*)$/.test(a) ? cuantos : cuantos.toLowerCase()) + b)}</p>}
          </div>
          <div className={`puertas${ministerios.length > 6 ? ' muchas' : ''}`} id="mins">
            {ministerios.map((m, i) => (
              <button
                key={m.nombre}
                type="button"
                className={`puerta${esLargo(m.nombre) ? ' largo' : ''}${i ? '' : ' on'}`}
                style={{ ...estiloColor(m.color), '--k': escalaNombre(m.nombre), '--i': i, '--x': m.encuadre.x, '--y': m.encuadre.y } as CSSProperties}
                data-i={i}
                aria-haspopup="dialog"
              >
                <img loading="lazy" decoding="async" src={m.medios[0].src} srcSet={m.medios[0].srcSet} sizes="(max-width:600px) 100vw, 640px" alt="" />
                <span className="nm" aria-hidden="true">{m.nombre}</span>
                <span className="ab">
                  <strong>{m.nombre}</strong>
                  <span className="t">{m.resumen ?? m.descripcion}</span>
                  <span className="v">{t.verFotos} <span aria-hidden="true">→</span></span>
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
