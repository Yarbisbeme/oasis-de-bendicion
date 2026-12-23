import { z } from 'zod';
import { esquemaTarjeta, MAX_PEDIDO } from './asistente';
import { MAX_TEXTO } from './instagram';

/* Lo que la IA puede hacer con un texto del panel sin salir de él: el menú que sale al seleccionar, con clic derecho o con «Usar IA».
   Cada campo dice de qué clase es, y la clase dice qué se le ofrece. Los que no tienen clase (dirección, nombres, enlaces) no tienen IA. */

export type Clase = 'titulo' | 'frase' | 'texto' | 'instagram' | 'google' | 'verso';

type Opcion = {
  nombre: string;
  /** Dónde va lo que escribe: en lugar de lo elegido, como primera línea o al final. "mira": solo se lee, no se pone. */
  va: 'cambia' | 'primera' | 'final' | 'mira';
  /** Sirve aunque el campo esté vacío. */
  vacio?: true;
  /** Una sola respuesta: no hay varias formas de corregir. */
  una?: true;
};
export const RETOQUES = {
  reescribir: { nombre: 'Reescribir', va: 'cambia' },
  corto: { nombre: 'Más corto', va: 'cambia' },
  largo: { nombre: 'Más largo', va: 'cambia' },
  calido: { nombre: 'Más cálido', va: 'cambia' },
  claro: { nombre: 'Más claro para quien busca', va: 'cambia' },
  corregir: { nombre: 'Corregir', va: 'cambia', una: true },
  ideas: { nombre: 'Ideas', va: 'cambia', vacio: true },
  gancho: { nombre: 'Mejor primera línea', va: 'primera' },
  cierre: { nombre: 'Invitación final', va: 'final' },
  etiquetas: { nombre: 'Etiquetas', va: 'final' },
  citas: { nombre: 'Sugerir versículos', va: 'mira', vacio: true },
  otra: { nombre: 'Pedir otra cosa', va: 'cambia', vacio: true },
} as const satisfies Record<string, Opcion>;
export type Retoque = keyof typeof RETOQUES;
export const opcion = (r: Retoque): Opcion => RETOQUES[r];

/** Lo que se ofrece en cada clase. Los tres primeros salen en la barra al seleccionar. */
const OFRECE: Record<Clase, Retoque[]> = {
  titulo: ['reescribir', 'corto', 'ideas', 'calido', 'corregir', 'otra'],
  // en su sitio puede ir una frase propia o un versículo
  frase: ['reescribir', 'corto', 'ideas', 'calido', 'corregir', 'citas', 'otra'],
  texto: ['reescribir', 'corto', 'ideas', 'calido', 'largo', 'corregir', 'otra'],
  instagram: ['reescribir', 'corto', 'ideas', 'gancho', 'cierre', 'etiquetas', 'calido', 'largo', 'corregir', 'otra'],
  google: ['claro', 'corto', 'ideas', 'corregir', 'otra'],
  // la Biblia no se reescribe
  verso: ['citas'],
};
export const CLASES = Object.keys(OFRECE) as Clase[];
/** Un texto que empieza entre comillas es un versículo, esté donde esté. */
export const claseDe = (clase: Clase, texto: string): Clase => (/^\s*["“«]/.test(texto) ? 'verso' : clase);
export const ofrece = (clase: Clase, texto: string) => OFRECE[claseDe(clase, texto)].filter((r) => texto.trim() || opcion(r).vacio);

/** El texto con lo que escribió la IA ya puesto en su sitio. */
export function conVersion(r: Retoque, texto: string, desde: number, hasta: number, version: string) {
  const { va } = opcion(r);
  if (va === 'final') return `${texto.trimEnd()}\n\n${version}`;
  if (va === 'primera') { const fin = texto.indexOf('\n'); return version + (fin < 0 ? '' : texto.slice(fin)); }
  return texto.slice(0, desde) + version + texto.slice(hasta);
}
/** Cuántas letras puede tener la versión para que el campo no se pase. */
export const caben = (r: Retoque, texto: string, desde: number, hasta: number, max: number) => max - conVersion(r, texto, desde, hasta, '').length;

export const sinComillas = (t: string) => t.replace(/^(["“«])([^"”»]*)["”»]$/, '$2').trim();
/** Los textos de la web no tienen renglones: los de Instagram sí. */
export const enUnRenglon = (t: string) => t.replace(/\s*\n\s*/g, ' ');

const SEPARA = '===';
export const PIDE_SEPARAR = `Separa cada versión de la siguiente con una línea que tenga solo ${SEPARA}. No las numeres ni les pongas título.`;
/** Las versiones que van llegando. Sirve con la respuesta a medias. */
export const versionesDe = (respuesta: string, renglones: boolean) => respuesta.split(/^[ \t]*={2,}[ \t]*$/m)
  .map((v) => sinComillas(v.trim().replace(/^(?:versi[oó]n\s*\d+\s*[:.)-]|\d+[.)])\s*/i, '')))
  .map((v) => (renglones ? v : enUnRenglon(v))).filter((v) => v && !/^=+$/.test(v));

/** Lo que la IA dejó por completar, como [hora]. */
export const porCompletar = (t: string) => t.match(/\[[^[\]\n]{1,40}\]/)?.[0];

export const MAX_ALREDEDOR = 1500, MAX_VISTAS = 9;
export const esquemaRetoque = z.strictObject({
  retoque: z.enum(Object.keys(RETOQUES) as [Retoque, ...Retoque[]]),
  clase: z.enum(CLASES as [Clase, ...Clase[]]),
  /** El nombre del campo, para que sepa qué escribe. */
  campo: z.string().trim().max(120),
  texto: z.string().max(MAX_TEXTO),
  desde: z.number().int().min(0),
  hasta: z.number().int().min(0),
  caben: z.number().int().min(1, 'Ya no caben más letras en este texto.').max(MAX_TEXTO),
  pedido: z.string().trim().max(MAX_PEDIDO).optional(),
  /** Lo que se lee al lado en esa parte de la web, con los cambios sin publicar. */
  alrededor: z.string().trim().max(MAX_ALREDEDOR).optional(),
  /** Las que ya vio, para que no las repita. */
  vistas: z.array(z.string().max(MAX_TEXTO)).max(MAX_VISTAS).optional(),
  tarjeta: esquemaTarjeta.optional(),
}).refine((p) => p.desde <= p.hasta && p.hasta <= p.texto.length, 'Selecciona el texto otra vez.')
  .refine((p) => ofrece(p.clase, p.texto).includes(p.retoque), 'Eso no se puede hacer con este texto.')
  .refine((p) => p.retoque !== 'otra' || !!p.pedido, 'Escribe qué necesitas.');
export type PedidoRetoque = z.infer<typeof esquemaRetoque>;
