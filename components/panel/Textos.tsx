'use client';

import { useState } from 'react';
import { claves, renglonesDe, TEXTOS, textosDe, ZONAS, type ClaveTexto, type Zona } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';
import { Campo } from './Campo';
import type { Cambia } from './Editor';

type Parte = { c: Contenido; cambiar: Cambia };

function pon(c: Contenido, k: ClaveTexto, v: string) {
  const t = { ...c.textos };
  if (v === TEXTOS[k].de) delete t[k]; else t[k] = v;
  if (Object.keys(t).length) c.textos = t; else delete c.textos;
}

/** Los textos de una parte de la web, agrupados como se ven. */
export function Textos({ c, cambiar, zona, grupo }: Parte & { zona: Zona; grupo?: string }) {
  const suyos = claves.filter((k) => TEXTOS[k].zona === zona && (grupo === undefined || TEXTOS[k].grupo === grupo)), t = textosDe(c);
  return [...new Set(suyos.map((k) => TEXTOS[k].grupo))].map((g) => (
    <section className="grupo" key={g}>
      {g && <h3>{g}</h3>}
      <div className="campos">
        {suyos.filter((k) => TEXTOS[k].grupo === g).map((k) => {
          const { nombre, max, largo, lista, opcional, ayuda } = TEXTOS[k];
          if (lista) return <Lista key={k} texto={nombre} ayuda={ayuda} max={max} valor={renglonesDe(t[k])} cambiar={(l) => cambiar((x) => pon(x, k, l.join('\n')))} />;
          const nota = k === 'pieDorado' && t.pieDorado && !t.pieGrande.includes(t.pieDorado.trim()) ? 'No coincide con el texto grande, así que no se resalta. Cópiala tal cual.' : ayuda;
          return <Campo key={k} texto={nombre} ayuda={nota ?? (opcional ? 'Opcional. Vacío no aparece.' : undefined)} max={max} largo={largo} valor={t[k]} cambiar={(v) => cambiar((x) => pon(x, k, v))} />;
        })}
      </div>
    </section>
  ));
}

/** Un elemento por renglón. */
export function Lista({ texto, ayuda = 'Uno por renglón.', max, valor, cambiar }: { texto: string; ayuda?: string; max: number; valor: string[]; cambiar: (l: string[]) => void }) {
  const [v, setV] = useState(valor.join('\n'));
  return <Campo texto={texto} ayuda={ayuda} max={max} largo valor={v} cambiar={(n) => { setV(n); cambiar(renglonesDe(n)); }} />;
}

/** El nombre de esta parte dentro del panel. Solo lo ve el equipo, por eso no hace falta publicarlo. */
export function NombreZona({ c, cambiar, zona }: Parte & { zona: Zona }) {
  return (
    <section className="grupo">
      <h3>En este panel</h3>
      <div className="campos">
        <Campo texto="Nombre de esta parte" ayuda="Solo lo ve el equipo. Se guarda sin publicar." max={24} valor={c.nombres?.[zona] ?? ZONAS[zona]}
          cambiar={(v) => cambiar((x) => {
            const n = { ...x.nombres };
            if (v === ZONAS[zona]) delete n[zona]; else n[zona] = v;
            if (Object.keys(n).length) x.nombres = n; else delete x.nombres;
          })} />
      </div>
    </section>
  );
}
