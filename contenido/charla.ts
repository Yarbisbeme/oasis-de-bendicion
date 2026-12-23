import { z } from 'zod';
import { esquemaTarjeta } from './asistente';
import { MAX_TEXTO } from './instagram';
import { CLASES, MAX_ALREDEDOR, sinComillas, type Clase } from './retoques';

/* La conversación con el asistente al lado de los textos. No se guarda en ninguna parte: el navegador manda en cada mensaje lo último que se habló. */

export type Mensaje = { de: 'yo' | 'ia'; texto: string };
export const MAX_MENSAJE = 1500, MAX_DE_IA = 4000, RECUERDA = 11;

/** La IA pone entre estas marcas lo que se puede usar tal cual. Lo demás es lo que comenta. */
export const PIDE_MARCAS = 'Cada texto listo para usar va entre una línea <texto> y otra línea </texto>, sin nada más dentro: ni comillas, ni números, ni comentarios. Lo que comentes va fuera.';
export type Trozo = { usar: boolean; texto: string };
/** Separa lo que se puede usar de lo que comenta. Sirve con la respuesta a medias: lo que no llegó a cerrarse no se puede usar. */
export function trozosDe(respuesta: string): Trozo[] {
  const t = respuesta.replace(/<\/?[a-z]{0,5}$/i, ''), todos: Trozo[] = [];
  let i = 0;
  for (const m of t.matchAll(/<texto>([\s\S]*?)(<\/texto>|$)/gi)) {
    todos.push({ usar: false, texto: t.slice(i, m.index) }, { usar: !!m[2], texto: sinComillas(m[1].trim()) });
    i = m.index + m[0].length;
  }
  return [...todos, { usar: false, texto: t.slice(i) }].map((x) => ({ ...x, texto: x.texto.replace(/<\/?texto>/gi, '').trim() })).filter((x) => x.texto);
}

/** Lo último que se habló, empezando siempre por la persona. */
export function recuerdo(todos: Mensaje[]): Mensaje[] {
  const ultimos = todos.slice(-RECUERDA), desde = ultimos.findIndex((m) => m.de === 'yo');
  return ultimos.slice(Math.max(0, desde)).map((m) => ({ de: m.de, texto: m.texto.slice(0, m.de === 'yo' ? MAX_MENSAJE : MAX_DE_IA) }));
}

export const esquemaCharla = z.strictObject({
  charla: z.array(z.strictObject({ de: z.enum(['yo', 'ia']), texto: z.string().trim().min(1, 'Escribe qué necesitas.').max(MAX_DE_IA) })).min(1).max(RECUERDA),
  sitio: z.enum(['Instagram', 'la web']),
  /** El texto que se está trabajando, tal como está ahora. */
  campo: z.strictObject({
    nombre: z.string().trim().max(120),
    clase: z.enum(CLASES as [Clase, ...Clase[]]),
    max: z.number().int().min(1).max(MAX_TEXTO),
    texto: z.string().max(MAX_TEXTO),
    /** Lo que la persona seleccionó. */
    parte: z.string().max(MAX_TEXTO).optional(),
  }).optional(),
  alrededor: z.string().trim().max(MAX_ALREDEDOR).optional(),
  tarjeta: esquemaTarjeta.optional(),
}).refine((p) => p.charla[0].de === 'yo' && p.charla.at(-1)!.de === 'yo', 'Escribe qué necesitas.')
  .refine((p) => p.charla.every((m) => m.de === 'ia' || m.texto.length <= MAX_MENSAJE), `El mensaje pasa de ${MAX_MENSAJE} letras.`);
export type PedidoCharla = z.infer<typeof esquemaCharla>;
