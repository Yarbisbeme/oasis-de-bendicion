'use client';

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { anchoDeTitulo } from '@/contenido/portada';
import { TEXTOS, textosDe, type ClaveTexto } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';
import type { Clase } from '@/contenido/retoques';
import type { Cambia } from './Editor';
import { Retoque } from './Retoque';

/* Un texto de la web que se cambia escribiendo encima. Se ve con su letra y su color, que no se pueden tocar.
   Lo que se lee es una copia ("espejo") con los colores; el cuadro para escribir va encima, transparente. */

export type Estilo = 'portada' | 'titulo' | 'subtitulo' | 'luz' | 'lead' | 'verso' | 'ref' | 'rotulo' | 'nombre' | 'direccion' | 'gigante' | 'cinta' | 'enlace' | 'texto' | 'g-titulo' | 'g-texto'
  /** Toma la letra de donde está puesto: para las partes que usan los mismos estilos de la web. */
  | 'igual';
type Resalta = { texto?: string; color: 'oro' | 'azul'; cambiar: (parte: string | undefined, todo: string) => void };
/** Qué ayuda da la IA según la letra. Lo que no está aquí (citas, etiquetas, nombres, dirección, enlaces) son datos: la IA no los toca. */
const CLASE: Partial<Record<Estilo, Clase>> = {
  portada: 'titulo', titulo: 'titulo', subtitulo: 'titulo', luz: 'frase', gigante: 'titulo', lead: 'texto', texto: 'texto', verso: 'verso', 'g-titulo': 'google', 'g-texto': 'google',
};
type Props = {
  /** Solo si no es la de su letra. null: sin IA. */
  ia?: Clase | null;
  como: Estilo; nombre: string; valor: string; max: number; ayuda?: string; ejemplo?: string;
  /** Ocupa solo lo que mide el texto: botones, menú, etiquetas. */
  corto?: boolean;
  comillas?: boolean;
  /** Unas palabras del texto que van en otro color. */
  resalta?: Resalta;
  cambiar: (v: string) => void;
  tecla?: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  alSalir?: () => void;
};

/** Al escribir, la parte de color sigue a sus palabras aunque se muevan o cambien. */
export function seguir(antes: string, despues: string, parte?: string): string | undefined {
  const p = parte ? antes.indexOf(parte) : -1;
  if (p < 0) return undefined;
  const q = p + parte!.length, tope = Math.min(antes.length, despues.length);
  let a = 0, z = 0;
  while (a < tope && antes[a] === despues[a]) a++;
  while (z < tope - a && antes[antes.length - 1 - z] === despues[despues.length - 1 - z]) z++;
  const fin = antes.length - z, corre = despues.length - antes.length;
  if (fin <= p && a < p) return parte;
  if (a > q) return parte;
  if (a >= p && fin <= q) return despues.slice(p, q + corre).trim() ? despues.slice(p, q + corre) : undefined;
  return undefined;
}

export function Vivo({ como, nombre, valor, max, ayuda, ejemplo, corto, comillas, resalta, cambiar, tecla, alSalir, ia = CLASE[como] ?? null }: Props) {
  const id = useId(), pista = useRef<HTMLSpanElement>(null), campo = useRef<HTMLTextAreaElement>(null), [elegido, setElegido] = useState('');
  const corte = resalta?.texto ? valor.indexOf(resalta.texto) : -1, fin = corte + (resalta?.texto?.length ?? 0), quedan = max - valor.length;
  const color = resalta?.color === 'azul' ? 'azul' : 'dorado';
  // en el celular se elige arrastrando los tiradores, y eso solo lo avisa el documento
  const conColor = !!resalta;
  useEffect(() => {
    if (!conColor) return;
    const ver = () => { const t = campo.current; if (t && document.activeElement === t) setElegido(t.value.slice(t.selectionStart, t.selectionEnd).trim()); };
    document.addEventListener('selectionchange', ver);
    return () => document.removeEventListener('selectionchange', ver);
  }, [conColor]);
  const alEscribir = (v: string) => {
    const limpio = v.replace(/\s*\n\s*/g, ' ');
    if (resalta) resalta.cambiar(seguir(valor, limpio, resalta.texto), limpio); else cambiar(limpio);
  };
  /** Este momento del texto, con las palabras que van en otro color. */
  const foto = () => ({
    poner: (v: string) => { const l = v.replace(/\s*\n\s*/g, ' '); if (resalta) resalta.cambiar(seguir(valor, l, resalta.texto), l); else cambiar(l); },
    volver: () => { if (resalta) resalta.cambiar(resalta.texto, valor); else cambiar(valor); },
  });
  // la ayuda no se sale de la pantalla
  const acomodar = () => requestAnimationFrame(() => {
    const e = pista.current;
    if (!e) return;
    e.style.marginLeft = '0px';
    const sobra = e.getBoundingClientRect().right - (document.documentElement.clientWidth - 12);
    if (sobra > 0) e.style.marginLeft = `${-sobra}px`;
  });
  return (
    <span className={`vivo v-${como}${corto ? ' corto' : ''}${comillas && valor ? ' comillas' : ''}`} style={como === 'titulo' ? { '--em': anchoDeTitulo(valor || ejemplo || nombre) } as CSSProperties : undefined}>
      <span className={valor ? 'espejo' : 'espejo sin'} aria-hidden="true">
        {!valor ? ejemplo ?? `+ ${nombre}` : corte < 0 ? valor : <>{valor.slice(0, corte)}<em className={resalta!.color}>{valor.slice(corte, fin)}</em>{valor.slice(fin)}</>}
        {comillas && valor && '”'}{'\u200b'}
      </span>
      <textarea ref={campo} rows={1} value={valor} maxLength={max} aria-label={nombre} aria-describedby={id} spellCheck autoComplete="off"
        onChange={(e) => alEscribir(e.target.value)}
        onFocus={acomodar} onBlur={() => { setElegido(''); alSalir?.(); }}
        onKeyDown={(e) => { tecla?.(e); if (e.key === 'Enter') e.preventDefault(); if (e.key === 'Escape') e.currentTarget.blur(); }} />
      <span className="pista" ref={pista}>
        <span id={id}><b>{nombre}</b>{ayuda && ` ${ayuda}`}{resalta && !elegido && valor && ` Selecciona ${corte < 0 ? 'unas' : 'otras'} palabras para ponerlas en ${color}.`}{quedan <= Math.max(5, max * 0.2) && ` Quedan ${quedan} letras.`}</span>
        {resalta && (elegido || corte >= 0) && (
          <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => resalta.cambiar(elegido && elegido !== resalta.texto ? elegido : undefined, valor)}>
            {elegido && elegido !== resalta.texto ? `Poner en ${color}` : `Quitar el ${color}`}
          </button>
        )}
        {ia && <Retoque campo={campo} clase={comillas ? 'verso' : ia} nombre={nombre} max={max} valor={valor} foto={foto}
          color={resalta && { nombre: color, tiene: resalta.texto, cambiar: (parte) => resalta.cambiar(parte, valor) }} />}
      </span>
    </span>
  );
}

export type Parte = { c: Contenido; cambiar: Cambia };

export function ponTexto(c: Contenido, k: ClaveTexto, v: string) {
  const t = { ...c.textos };
  if (v === TEXTOS[k].de) delete t[k]; else t[k] = v;
  if (Object.keys(t).length) c.textos = t; else delete c.textos;
}

/** Uno de los textos sueltos de la web (contenido/textos.ts). */
export function T({ c, cambiar, k, ...resto }: Parte & { k: ClaveTexto } & Pick<Props, 'como' | 'corto' | 'comillas' | 'resalta'>) {
  const { nombre, max, ayuda, opcional } = TEXTOS[k];
  return <Vivo {...resto} nombre={nombre} max={max} ayuda={ayuda ?? (opcional ? 'Si lo dejas vacío, no sale.' : undefined)} valor={textosDe(c)[k]} cambiar={(v) => cambiar((x) => ponTexto(x, k, v))} />;
}

/** Una lista corta: Enter agrega otro, y el que se queda vacío se quita. */
export function Items({ nombre, valor, max, tope, como, cambiar }: { nombre: string; valor: string[]; max: number; tope: number; como: Estilo; cambiar: (l: string[]) => void }) {
  const [lista, setLista] = useState(valor), caja = useRef<HTMLUListElement>(null);
  const pon = (l: string[]) => { setLista(l); const llenos = l.filter((x) => x.trim()); if (llenos.length) cambiar(llenos); };
  const enfocar = (i: number) => setTimeout(() => caja.current?.querySelectorAll('textarea')[i]?.focus());
  const agregar = (i: number) => { if (lista.length < tope) { setLista([...lista.slice(0, i), '', ...lista.slice(i)]); enfocar(i); } };
  return (
    <ul ref={caja} className={`items i-${como}`} aria-label={nombre}>
      {lista.map((x, i) => (
        <li key={i}>
          <Vivo como={como} corto ia={null} nombre={`${nombre}, ${i + 1}`} ayuda="Enter agrega otro. Si lo borras, se quita." ejemplo="Escribe aquí" valor={x} max={max} cambiar={(v) => pon(lista.map((y, j) => (j === i ? v : y)))}
            alSalir={() => { if (!x.trim() && lista.length > 1) pon(lista.filter((_, j) => j !== i)); }}
            tecla={(e) => {
              if (e.key === 'Enter' && x.trim()) agregar(i + 1);
              if (e.key === 'Backspace' && !x && i > 0) { e.preventDefault(); enfocar(i - 1); }
            }} />
        </li>
      ))}
      {lista.length < tope && <li className="otro"><button type="button" onClick={() => agregar(lista.length)}>+ Agregar</button></li>}
    </ul>
  );
}
