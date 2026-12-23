'use client';

import { useState, type FormEvent } from 'react';
import { frasesPropias, MAX_FRASES } from '@/contenido/frases';
import type { FraseWeb } from '@/contenido/tipos';
import { Vivo, type Parte } from './Vivo';

const AYUDA_CITA = 'Solo si es un versículo. Con cita, la frase sale entre comillas.';

export function FrasesWeb({ c, cambiar }: Parte) {
  const frases = frasesPropias(c), [texto, setTexto] = useState(''), [cita, setCita] = useState(''), [azul, setAzul] = useState<string>();
  const con = (f: (l: FraseWeb[]) => void) => cambiar((x) => { const l = structuredClone(frasesPropias(x)); f(l); x.frases = l; });
  const agregar = (e: FormEvent) => {
    e.preventDefault();
    con((l) => { l.push({ texto: texto.trim(), ...(cita.trim() && { ref: cita.trim() }), ...(azul?.trim() && { destaca: azul.trim() }) }); });
    setTexto(''); setCita(''); setAzul(undefined);
  };
  return (
    <>
      {frases.map((f, i) => (
        <section className="escena claro" key={i} aria-label={`Frase ${i + 1}`}>
          <Vivo como="luz" nombre={`Frase ${i + 1}`} valor={f.texto} max={180} comillas={!!f.ref} cambiar={(v) => con((l) => { l[i].texto = v; })}
            resalta={{ texto: f.destaca, color: 'azul', cambiar: (parte, todo) => con((l) => { l[i].texto = todo; if (parte) l[i].destaca = parte; else delete l[i].destaca; }) }} />
          <Vivo como="ref" nombre="Cita bíblica" ayuda={AYUDA_CITA} valor={f.ref ?? ''} max={40} cambiar={(v) => con((l) => { if (v) l[i].ref = v; else delete l[i].ref; })} />
          {frases.length > 1 && <button type="button" className="texto peligro quitar" onClick={() => con((l) => { l.splice(i, 1); })}>Quitar esta frase</button>}
        </section>
      ))}
      {c.frase && (
        <section className="escena claro">
          <h3>La puso la Reserva</h3>
          <p>{c.frase.texto} {c.frase.ref && <small>{c.frase.ref}</small>}</p>
          <button type="button" className="texto peligro quitar" onClick={() => cambiar((x) => { delete x.frase; })}>Quitar de la web</button>
        </section>
      )}
      {frases.length < MAX_FRASES && (
        <form className="escena claro nueva" onSubmit={agregar}>
          <Vivo como="luz" nombre="Frase o versículo" ejemplo="Escribe otra frase" valor={texto} max={180} comillas={!!cita} cambiar={setTexto}
            resalta={{ texto: azul, color: 'azul', cambiar: (parte, todo) => { setTexto(todo); setAzul(parte); } }} />
          <Vivo como="ref" nombre="Cita bíblica" ayuda={AYUDA_CITA} valor={cita} max={40} cambiar={setCita} />
          <button className="boton quitar" disabled={!texto.trim()}>Agregar frase</button>
        </form>
      )}
    </>
  );
}
