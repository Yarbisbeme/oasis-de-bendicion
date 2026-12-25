'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';
import { abrirHojaBaja, EnBarra, hojaEnHistoria, soltarHojas, useDeslizar, useDeslizarPantalla, useHojaBaja } from './HojaBaja';
import { marcarPaso, type Paso } from './paso';

/** Una parte de la página: se elige con un botón o, si tiene dirección, con un enlace. */
/** marca: lo que tiene de distinto, en palabras (tuyo sin avisar, nuevo de alguien, sin publicar). */
export type Parte = { clave: string; nombre: string; breve?: string; cambio?: boolean; marca?: string; tono?: 'tuyo' | 'otro' | 'web'; href?: string };
type Props = { items: Parte[]; actual: string; elegir?: (clave: string, reemplazar?: boolean, paso?: Paso) => void; etiqueta: string; acciones?: ReactNode };

const Flecha = ({ d }: { d: string }) => <svg viewBox="0 0 22 22" aria-hidden="true"><path d={d} /></svg>;
const IZQ = 'M13 5l-6 6 6 6', DER = 'M9 5l6 6-6 6';

/**
 * En el celular, las partes de una página en la barra de abajo: las flechas pasan a la anterior o a la siguiente
 * (de la última se vuelve a la primera), igual que deslizar a los lados sobre la barra, y el nombre abre la lista entera,
 * numerada, con lo que es cada una.
 * En computadora no se ve: ahí siguen el índice o las pestañas de siempre.
 */
export function Partes({ items, actual, elegir, etiqueta, acciones }: Props) {
  const router = useRouter();
  const [abierta, setAbierta, gestos] = useHojaBaja('partes');
  const i = Math.max(0, items.findIndex((p) => p.clave === actual)), aqui = items[i];
  const antes = items[(i - 1 + items.length) % items.length], despues = items[(i + 1) % items.length];

  // la parte nueva entra por el lado hacia el que se va: la siguiente por la derecha, la anterior por la izquierda
  // con una hoja abierta, se cierra y la parte nueva ocupa su entrada: «atrás» vuelve directo a la parte de antes
  const pasar = (p: Parte, paso: 1 | -1) => {
    const lado: Paso = paso === 1 ? 'adelante' : 'atras', sustituye = soltarHojas();
    marcarPaso(lado);
    if (p.href) { if (sustituye) router.replace(p.href); else router.push(p.href); }
    else { elegir?.(p.clave, sustituye, lado); scrollTo({ top: 0 }); }
  };
  // deslizar a los lados, sobre la barra o en cualquier lugar de la página, hace lo mismo que las flechas
  useDeslizar((paso) => { if (items.length > 1) pasar(paso === 1 ? despues : antes, paso); });
  useDeslizarPantalla(items.length > 1);

  const ir = (p: Parte, clase: string, contenido: ReactNode, etiquetaIr?: string, cerrar = false) => {
    // con un enlace se va a otra página, que ya ocupa el sitio en el historial
    // desde la hoja, lo elegido ocupa la entrada que dejó la hoja: «atrás» vuelve directo a la parte de antes
    const otra = p.clave !== actual, lado: Paso = !cerrar && p === antes && p !== despues ? 'atras' : 'adelante';
    const alTocar = (e: MouseEvent) => {
      const sustituye = cerrar && otra && hojaEnHistoria();
      if (otra) marcarPaso(lado);
      if (cerrar) setAbierta(false, otra);
      if (p.href) { if (sustituye) { e.preventDefault(); router.replace(p.href); } }
      else { elegir?.(p.clave, sustituye, lado); scrollTo({ top: 0 }); }
    };
    return p.href
      ? <Link href={p.href} className={clase} aria-label={etiquetaIr} aria-current={cerrar && p.clave === actual ? 'page' : undefined} onClick={alTocar}>{contenido}</Link>
      : <button type="button" className={clase} aria-label={etiquetaIr} aria-current={cerrar && p.clave === actual ? 'true' : undefined} onClick={alTocar}>{contenido}</button>;
  };

  return (
    <EnBarra>
      {items.length > 1 && ir(antes, 'partes-flecha', <Flecha d={IZQ} />, `Anterior: ${antes.nombre}`)}
      <button type="button" className="partes-nombre" aria-expanded={abierta} aria-controls="partes-hoja" onClick={() => (abierta ? setAbierta(false) : abrirHojaBaja('partes'))}>
        <span key={aqui.clave} className="partes-aqui"><span>{aqui.nombre}</span>{aqui.marca && <small className={aqui.tono}><span className="oculto">, </span>{aqui.marca}</small>}</span>
        <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 9l4-4 4 4" /></svg>
      </button>
      {items.length > 1 && ir(despues, 'partes-flecha', <Flecha d={DER} />, `Siguiente: ${despues.nombre}`)}
      {acciones && <span className="partes-acciones">{acciones}</span>}
      <div className={abierta ? 'fondo-bajo abierto' : 'fondo-bajo'} aria-hidden="true" onClick={() => setAbierta(false)} />
      <div className={abierta ? 'hoja-baja partes-hoja abierta' : 'hoja-baja partes-hoja'} id="partes-hoja" {...gestos}>
        <span className="hoja-asa" aria-hidden="true" />
        <nav aria-label={etiqueta}>
          <ol>
            {items.map((p, n) => (
              <li key={p.clave}>
                {ir(p, 'parte', (
                  <>
                    <span className="parte-num" aria-hidden="true">{String(n + 1).padStart(2, '0')}</span>
                    <span className="parte-texto">
                      <span className="parte-nombre">{p.nombre}{p.cambio && !p.marca && <i className="parte-cambio"><span className="oculto">, con cambios sin publicar</span></i>}</span>
                      {p.breve && <small>{p.breve}</small>}
                    </span>
                    {p.marca && <span className={`parte-marca ${p.tono ?? 'web'}`}><span className="oculto">, </span>{p.marca}</span>}
                  </>
                ), undefined, true)}
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </EnBarra>
  );
}
