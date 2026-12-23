import { z } from 'zod';
import { MAX_ALT, MAX_FOTOS } from './instagram';

/* Lo que la IA debe saber de la iglesia y que la web no dice. Lo demás (misión, visión, ministerios, horarios, actividades)
   lo toma sola de lo publicado, así que nunca hay que escribirlo dos veces. */

export const CAMPOS = {
  voz: { nombre: 'Cómo hablamos', max: 600, ejemplo: 'Cálidos y cercanos, con esperanza. Tuteamos. Frases cortas y pocos emojis.' },
  publico: { nombre: 'A quién le hablamos', max: 300, ejemplo: 'Familias de Sabana Toro y jóvenes que todavía no conocen la iglesia.' },
  biblia: { nombre: 'Versión de la Biblia', max: 60, ejemplo: 'Reina-Valera 1960' },
  si: { nombre: 'Palabras que usamos', max: 400, ejemplo: 'Familia, casa, Dios te espera, bienvenido.' },
  no: { nombre: 'Lo que evitamos', max: 400, ejemplo: 'Política, comparar con otras iglesias, prometer milagros.' },
  fechas: { nombre: 'Fechas de la iglesia', max: 600, ejemplo: '15 de marzo: aniversario de la iglesia\nÚltimo sábado de cada mes: vigilia' },
  ahora: { nombre: 'Lo que está pasando ahora', max: 800, ejemplo: 'Serie de predicación: "Volver a casa". Campaña de ayuno en enero. A los jóvenes les gustan los reels cortos con música.' },
} as const;

export type CampoPerfil = keyof typeof CAMPOS;
export const camposPerfil = Object.keys(CAMPOS) as CampoPerfil[];
export type Perfil = Partial<Record<CampoPerfil, string>>;

export const esquemaPerfil = z.strictObject(
  Object.fromEntries(camposPerfil.map((k) => [k, z.string().trim().max(CAMPOS[k].max, `En «${CAMPOS[k].nombre}» caben ${CAMPOS[k].max} letras.`).optional()])) as Record<CampoPerfil, z.ZodOptional<z.ZodString>>,
);

/** Lo guardado, campo por campo: si uno no sirve se ignora ese y no se pierden los demás. */
export function perfilDe(x: unknown): Perfil {
  const p = (x ?? {}) as Record<string, unknown>;
  return Object.fromEntries(camposPerfil.flatMap((k) => (typeof p[k] === 'string' && p[k] ? [[k, p[k].slice(0, CAMPOS[k].max)]] : [])));
}

export const BIBLIA = 'Reina-Valera 1960';

/** Lo que se le puede pedir. El texto es la instrucción que recibe la IA. */
export const PEDIDOS = {
  instagram: { nombre: 'Texto para Instagram', pista: '¿De qué es la publicación?', ejemplo: 'Invitación al culto del domingo, con fotos de la alabanza' },
  ideas: { nombre: 'Ideas', pista: '¿Sobre qué tema o fecha? Puedes dejarlo vacío.', ejemplo: 'Las próximas dos semanas' },
  etiquetas: { nombre: 'Etiquetas', pista: '¿Para qué publicación?', ejemplo: 'Bautismos en el río este sábado' },
  libre: { nombre: 'Otra cosa', pista: '¿Qué necesitas?', ejemplo: 'Un mensaje corto para felicitar a las madres' },
} as const;

export type TipoPedido = keyof typeof PEDIDOS;
export const tiposPedido = Object.keys(PEDIDOS) as TipoPedido[];
export const MAX_PEDIDO = 600;

/** Desde la tarjeta de Instagram: el formato y lo que ya dice cada foto. */
export const esquemaTarjeta = z.strictObject({
  formato: z.enum(['publicacion', 'reel']),
  fotos: z.array(z.strictObject({ escrito: z.string().trim().max(400), seVe: z.string().trim().max(MAX_ALT) })).max(MAX_FOTOS),
});
export type Tarjeta = z.infer<typeof esquemaTarjeta>;

export const esquemaPedido = z.object({
  tipo: z.enum(tiposPedido as [TipoPedido, ...TipoPedido[]]),
  texto: z.string().trim().max(MAX_PEDIDO, `El pedido pasa de ${MAX_PEDIDO} letras.`),
  tarjeta: esquemaTarjeta.optional(),
}).refine((p) => p.tipo === 'ideas' || p.texto.length > 0, 'Escribe qué necesitas.');
export type PedidoTexto = z.infer<typeof esquemaPedido>;

export type Respuesta = { ok: true; texto: string; modelo: string; cortada: boolean } | { ok: false; error: string };
/** Cada renglón que manda el servidor: lo escrito hasta ahora, completo, y al final la respuesta. */
export type Trozo = { va: string } | { fin: Respuesta };
