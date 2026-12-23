'use client';

import { useId, useState, type CSSProperties } from 'react';
import { acercar, aHex, estiloColor, PALETA, type Color } from '@/contenido/colores';

/** Diez colores que combinan con la web, y uno libre que se acerca solo a ellos. */
export function ElegirColor({ valor, usados, cambiar }: { valor: Color; usados: { color: Color; nombre: string }[]; cambiar: (c: Color) => void }) {
  const id = useId(), [ajustado, setAjustado] = useState(false);
  const igual = (a: Color, b: Color) => aHex(a) === aHex(b);
  const propio = PALETA.find((p) => igual(p.color, valor)), otro = usados.find((u) => igual(u.color, valor));
  return (
    <fieldset className="colores">
      <legend>Color</legend>
      <div className="tonos">
        {PALETA.map((p) => {
          const de = usados.find((u) => igual(u.color, p.color));
          return (
            <label key={p.color} className="tono" style={estiloColor(p.color) as CSSProperties} title={de ? `${p.nombre}, lo usa ${de.nombre}` : p.nombre}>
              <input type="radio" name={id} checked={igual(p.color, valor)} onChange={() => { setAjustado(false); cambiar(p.color); }} />
              <span className="oculto">{p.nombre}{de && `, lo usa ${de.nombre}`}</span>
              {de && <i aria-hidden="true">En uso</i>}
            </label>
          );
        })}
        <label className={propio ? 'tono libre' : 'tono libre puesto'} style={propio ? undefined : (estiloColor(valor) as CSSProperties)} title="Otro color">
          <input type="color" aria-label="Otro color" value={aHex(valor)} onChange={(e) => { const c = acercar(e.target.value); setAjustado(c !== e.target.value); cambiar(c); }} />
          {propio && <span aria-hidden="true">+</span>}
        </label>
      </div>
      <small>
        {propio?.nombre ?? 'Tu color'}.{' '}
        {otro ? `También lo usa ${otro.nombre}. Mejor uno distinto para diferenciarlos.` : !propio && ajustado ? 'Lo acercamos a la paleta para que combine y el texto se lea.' : 'Con el + eliges otro; se acerca solo a la paleta de la web.'}
      </small>
    </fieldset>
  );
}
