import { TEXTOS, type ClaveTexto, type Zona } from './textos';
import type { Contenido } from './tipos';

/*
 * El contenido, campo por campo: así se guarda lo de cada quien y así se anota en el registro.
 * Un campo es una clave de primer nivel (muro, reuniones) o uno de los textos sueltos (textos.calle).
 */

export type Campo = string;
/** Lo que cambió una persona y lo que decía el borrador del equipo cuando empezó. null: lo quitó, o no había nada. */
export type Mios = { cambios: Record<Campo, unknown>; bases: Record<Campo, unknown> };
export const SIN_CAMBIOS: Mios = { cambios: {}, bases: {} };

type Obj = Record<string, unknown>;
const esObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

/** Compara sin importar el orden de las claves: la base de datos las reordena. */
export const huella = (v: unknown): string => JSON.stringify(v ?? null, (_, x) => (esObj(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
export const igual = (a: unknown, b: unknown) => huella(a) === huella(b);

export function camposDe(c: Partial<Contenido>): Campo[] {
  const t = c.textos ?? {};
  return [...Object.keys(c).filter((k) => k !== 'textos'), ...Object.keys(t).map((k) => `textos.${k}`)];
}

export function valor(c: Partial<Contenido>, campo: Campo): unknown {
  if (campo.startsWith('textos.')) return (c.textos as Obj | undefined)?.[campo.slice(7)] ?? null;
  return (c as Obj)[campo] ?? null;
}

/** Pone un valor en una copia. null lo quita. */
export function poner<T extends Partial<Contenido>>(c: T, campo: Campo, v: unknown): T {
  const copia = { ...c } as Obj;
  if (campo.startsWith('textos.')) {
    const t = { ...(copia.textos as Obj | undefined) };
    if (v === null || v === undefined) delete t[campo.slice(7)]; else t[campo.slice(7)] = v;
    if (Object.keys(t).length) copia.textos = t; else delete copia.textos;
  } else if (v === null || v === undefined) delete copia[campo];
  else copia[campo] = v;
  return copia as T;
}

/** Lo del equipo con lo de una persona encima. */
export function aplicar(equipo: Contenido, cambios: Mios['cambios']): Contenido {
  return Object.entries(cambios).reduce((c, [k, v]) => poner(c, k, structuredClone(v)), equipo);
}

/** Lo que una persona tiene distinto del equipo. Conserva la base de los campos que ya tenía cambiados. */
export function calcular(mio: Contenido, equipo: Contenido, antes: Mios): Mios {
  const r: Mios = { cambios: {}, bases: {} };
  for (const k of new Set([...camposDe(mio), ...camposDe(equipo)])) {
    const m = valor(mio, k), e = valor(equipo, k);
    if (igual(m, e)) continue;
    r.cambios[k] = m;
    r.bases[k] = k in antes.bases ? antes.bases[k] : e;
  }
  return r;
}

/**
 * Junta lo de una persona con lo que otra cambió después en el mismo campo.
 * Lo que solo cambió un lado queda; si los dos cambiaron lo mismo de distinta forma, es un choque.
 */
export function juntar(base: unknown, mio: unknown, suyo: unknown): { valor: unknown; choque: boolean } {
  if (igual(mio, suyo) || igual(suyo, base)) return { valor: mio, choque: false };
  if (igual(mio, base)) return { valor: suyo, choque: false };
  if (esObj(base) && esObj(mio) && esObj(suyo)) {
    const r: Obj = {};
    let choque = false;
    for (const k of new Set([...Object.keys(base), ...Object.keys(mio), ...Object.keys(suyo)])) {
      const j = juntar(base[k], mio[k], suyo[k]);
      choque ||= j.choque;
      if (j.valor !== undefined && j.valor !== null) r[k] = j.valor;
    }
    return { valor: r, choque };
  }
  // una lista que nadie alargó ni acortó se junta elemento por elemento
  if (Array.isArray(base) && Array.isArray(mio) && Array.isArray(suyo) && base.length === mio.length && base.length === suyo.length) {
    const partes = base.map((b, i) => juntar(b, mio[i], suyo[i]));
    return { valor: partes.map((p) => p.valor), choque: partes.some((p) => p.choque) };
  }
  return { valor: mio, choque: true };
}

/* ---------- dónde se ve cada campo ---------- */

const DE_CAMPO: Record<string, Zona> = {
  muro: 'muro', portada: 'muro', frase: 'frase', frases: 'frase', paneles: 'paneles', reuniones: 'reuniones', familia: 'familia',
  actividades: 'actividades', ministerios: 'ministerios', fe: 'fe', logo: 'menu', logos: 'menu', redes: 'menu',
};
/** null: no sale en la web (los nombres de las partes en el panel). */
export function zonaDe(campo: Campo): Zona | null {
  if (campo.startsWith('textos.')) return TEXTOS[campo.slice(7) as ClaveTexto]?.zona ?? null;
  return DE_CAMPO[campo] ?? null;
}

/** «Portada, Reuniones y Google». */
export const enLista = (nombres: string[]) => nombres.join(', ').replace(/, ([^,]*)$/, ' y $1');
