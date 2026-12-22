'use client';

import { useState, type FormEvent } from 'react';
import { frasesPropias, MAX_FRASES } from '@/contenido/frases';
import type { Contenido, FraseWeb } from '@/contenido/tipos';
import { Campo } from './Campo';
import type { Cambia } from './Editor';

export function FrasesWeb({ c, cambiar }: { c: Contenido; cambiar: Cambia }) {
  const frases = frasesPropias(c), [texto, setTexto] = useState(''), [cita, setCita] = useState('');
  const con = (f: (l: FraseWeb[]) => void) => cambiar((x) => { const l = structuredClone(frasesPropias(x)); f(l); x.frases = l; });
  const pon = (i: number, clave: 'destaca' | 'ref', v: string) => con((l) => { if (v) l[i][clave] = v; else delete l[i][clave]; });
  const agregar = (e: FormEvent) => {
    e.preventDefault();
    con((l) => { l.push({ texto: texto.trim(), ...(cita.trim() && { ref: cita.trim() }) }); });
    setTexto(''); setCita('');
  };
  return (
    <>
      {frases.map((f, i) => (
        <section className="bloque" key={i} aria-label={`Frase ${i + 1}`}>
          <Campo texto={`Frase ${i + 1}`} valor={f.texto} max={180} largo cambiar={(v) => con((l) => { l[i].texto = v; })} />
          <div className="fila apilar">
            {f.ref ? <p className="nota">Los versículos salen entre comillas y en un solo color.</p> : (
              <Campo texto="Parte en azul" valor={f.destaca ?? ''} max={180} cambiar={(v) => pon(i, 'destaca', v)}
                ayuda={f.destaca && !f.texto.includes(f.destaca) ? 'No coincide con la frase, así que no se resalta. Cópiala tal cual.' : 'Opcional. Copia aquí las palabras que quieras resaltar.'} />
            )}
            <Campo texto="Cita bíblica" ayuda="Solo si es un versículo." valor={f.ref ?? ''} max={40} cambiar={(v) => pon(i, 'ref', v)} />
          </div>
          {frases.length > 1 && <button type="button" className="texto peligro quitar" onClick={() => con((l) => { l.splice(i, 1); })}>Quitar esta frase</button>}
        </section>
      ))}
      {c.frase && (
        <section className="bloque">
          <h3>La puso la Reserva</h3>
          <p>{c.frase.texto} {c.frase.ref && <small>{c.frase.ref}</small>}</p>
          <button type="button" className="texto peligro quitar" onClick={() => cambiar((x) => { delete x.frase; })}>Quitar de la web</button>
        </section>
      )}
      {frases.length < MAX_FRASES && (
        <form className="bloque" onSubmit={agregar}>
          <h3>Agregar otra</h3>
          <Campo texto="Frase o versículo" valor={texto} max={180} largo cambiar={setTexto} />
          <Campo texto="Cita bíblica, si es un versículo" valor={cita} max={40} ejemplo="Salmo 23:1" cambiar={setCita} />
          <button className="boton quitar" disabled={!texto.trim()}>Agregar frase</button>
        </form>
      )}
    </>
  );
}
