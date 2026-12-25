'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { Eleccion } from '@/app/(panel)/panel/acciones';
import { enLista } from '@/contenido/campos';
import type { Cambio } from '@/contenido/registro';
import './avisos.css';

/** Lo que alguien tiene sin avisar, por parte de la web, como sale en la ventana de avisar. */
export type GrupoMio = { donde: string; que: string; cambios: Cambio[] };
/** Un choque, ya en palabras: lo de esta persona y lo de la otra. */
export type ChoqueVisto = { campo: string; donde: string; quien: string; filas: { que: string; mio: string; suyo: string }[] };
export type Gente = { nombre: string; admin: boolean }[];

type Props = {
  cuantos: number; grupos: GrupoMio[]; choques: ChoqueVisto[]; demas: Gente; admin: boolean;
  abierta: boolean; ocupado: boolean; error: string;
  abrir: () => void; cerrar: () => void; alAvisar: (nota: string, elecciones: Record<string, Eleccion>) => void;
};

const primero = (n: string) => n.trim().split(/\s+/)[0];

/** A quién le llega, dicho como se diría. */
function aQuien(demas: Gente, admin: boolean) {
  if (!demas.length) return 'Todavía no hay nadie más en el equipo.';
  const nombres = (g: Gente) => enLista(g.map((p) => primero(p.nombre)));
  if (admin) return `Le llega a ${nombres(demas)}.`;
  const pub = demas.filter((p) => p.admin), resto = demas.filter((p) => !p.admin);
  if (!resto.length) return `Le llega a ${nombres(pub)}, que ${pub.length === 1 ? 'puede' : 'pueden'} publicar.`;
  if (!pub.length) return `Le llega a ${nombres(resto)}.`;
  return `Le llega a ${nombres(pub)}, que ${pub.length === 1 ? 'puede' : 'pueden'} publicar, y a ${nombres(resto)}.`;
}

/**
 * Lo que alguien cambió se queda en su borrador hasta que avisa. Abajo, encima de la barra: cuántos cambios tiene y el botón.
 * La ventana enseña lo que sale, los choques con lo que otra persona avisó antes y a quién le llega.
 */
export function AvisarEquipo({ cuantos, grupos, choques, demas, admin, abierta, ocupado, error, abrir, cerrar, alAvisar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null), id = useId();
  const [nota, setNota] = useState(''), [elecciones, setElecciones] = useState<Record<string, Eleccion>>({});

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);
  // un choque nuevo empieza con lo de quien avisa
  useEffect(() => setElecciones((e) => Object.fromEntries(choques.map((c) => [c.campo, e[c.campo] ?? 'mio']))), [choques]);

  return (
    <>
      <div className="avisar-equipo" role="group" aria-label="Tus cambios sin avisar">
        <p><b>{cuantos === 1 ? '1 cambio tuyo' : `${cuantos} cambios tuyos`}</b><span>Solo tú los ves</span></p>
        <button type="button" className="boton fuerte" onClick={abrir}>Avisar a los demás</button>
      </div>
      <dialog ref={dialogo} className="dialogo hoja-avisar" aria-labelledby={`${id}-t`} onClose={cerrar} onCancel={cerrar}>
        <div className="hoja-avisar-cabeza">
          <h2 id={`${id}-t`}>Avisar a los demás</h2>
          <p>Tus cambios pasan al borrador del equipo. {admin ? 'La web no cambia hasta que publiques.' : 'La web no cambia hasta que un administrador publique.'}</p>
        </div>
        <div className="hoja-avisar-lista">
          {grupos.map((g, i) => (
            <section key={i} className="registro-cambio">
              <h3>{g.donde}: {g.que}</h3>
              {g.cambios.slice(0, 6).map((x, j) => (
                <div key={j} className="avisar-fila">
                  {x.que && <span>{x.que}</span>}
                  {x.foto ? <small>{x.antes && x.despues ? 'Otra foto' : x.despues ? 'Agregaste una foto' : 'Quitaste una foto'}</small>
                    : (x.antes || x.despues) && <p>{x.antes && <s>{x.antes}</s>}{x.antes && x.despues && ' '}{x.despues ?? <i>Lo quitaste</i>}</p>}
                </div>
              ))}
              {g.cambios.length > 6 && <small>Y {g.cambios.length - 6} cambios más.</small>}
            </section>
          ))}
        </div>
        {choques.map((c) => (
          <fieldset key={c.campo} className="choque">
            <legend>{primero(c.quien)} también cambió «{c.donde}»</legend>
            <dl>
              {c.filas.slice(0, 4).map((f, i) => (
                <div key={i}><dt>{f.que || 'Lo mismo'}</dt><dd><span>Tuyo: {f.mio || 'nada'}</span><span>De {primero(c.quien)}: {f.suyo || 'nada'}</span></dd></div>
              ))}
            </dl>
            <div className="choque-elegir">
              {(['mio', 'suyo'] as const).map((e) => (
                <label key={e}>
                  <input type="radio" name={`${id}-${c.campo}`} checked={elecciones[c.campo] === e} onChange={() => setElecciones((x) => ({ ...x, [c.campo]: e }))} />
                  {e === 'mio' ? 'Dejar lo tuyo' : `Dejar lo de ${primero(c.quien)}`}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="campo">
          <label htmlFor={`${id}-n`}>Algo que deban saber, si quieres</label>
          <textarea id={`${id}-n`} rows={2} maxLength={300} value={nota} placeholder="Por ejemplo: el pastor pidió mover el culto" onChange={(e) => setNota(e.target.value)} />
        </div>
        <p className="hoja-avisar-quien">{aQuien(demas, admin)}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="hoja-avisar-acciones">
          <button type="button" className="texto" onClick={cerrar}>Seguir editando</button>
          <button type="button" className="boton fuerte" disabled={ocupado} aria-busy={ocupado || undefined} onClick={() => alAvisar(nota, elecciones)}>
            {ocupado ? 'Avisando…' : 'Avisar a los demás'}
          </button>
        </div>
      </dialog>
    </>
  );
}
