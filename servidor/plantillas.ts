import 'server-only';
import { z } from 'zod';
import { MAX_ZOOM } from '@/contenido/diseno';
import { esArchivoIG, esArchivoPropio } from '@/contenido/esquema';
import { alDia, LETRAS, MAX_CAPAS, MAX_FOTOS_HOJA, MAX_NOMBRE, MAX_TEXTO_CAPA, type Guardada, type Hoja, type Plantilla } from '@/contenido/plantillas';
import type { Persona } from './sesion';
import { clienteSesion } from './supabase';

/* Las plantillas que guarda el equipo. Las de la iglesia viven en el código (contenido/plantillas.ts). */

const n = (min: number, max: number) => z.number().finite().min(min).max(max);
const color = z.custom<`#${string}`>((v) => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v), 'Ese color no es válido.');
const ajuste = z.strictObject({ x: n(-2000, 3000).optional(), y: n(-2000, 4000).optional(), w: n(4, 4000).optional(), h: n(4, 5000).optional(), tam: n(8, 1200).optional() });
const opacidad = n(0, 1).optional(), lista = <const T extends readonly { id: string }[]>(l: T) => l.map((x) => x.id) as T[number]['id'][];
const caja = {
  id: z.string().regex(/^[\w-]{1,24}$/), x: n(-2000, 3000), y: n(-2000, 4000), w: n(4, 4000), h: n(4, 5000), ancla: z.enum(['arriba', 'abajo', 'escala', 'sigue']), giro: n(-360, 360).optional(), fija: z.boolean().optional(),
  por: z.strictObject({ post: ajuste.optional(), historia: ajuste.optional(), cuadro: ajuste.optional(), hoja: ajuste.optional() }).optional(),
};
const tinta = z.union([z.enum(['texto', 'acento', 'fondo']), color]), borde = z.strictObject({ ancho: n(0, 80), color: tinta }).optional();

/** Lo que se acepta al guardar y al leer: nada raro llega al editor. "propio": de dónde pueden ser las fotos. */
const hoja = (propio: (ruta: string) => boolean) => z.strictObject({
  fondo: color,
  relleno: z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('degradado'), hasta: color, angulo: n(0, 360) }),
    // de antes de que la foto borrosa fuera una capa más (alDia)
    z.strictObject({ tipo: z.literal('foto'), src: z.string().max(500).refine(propio, 'Esa foto no es de la web.').nullable(), desenfoque: n(0, 1), tinte: n(0, 1) }),
  ]).optional(),
  capas: z.array(z.discriminatedUnion('tipo', [
    z.strictObject({
      ...caja, tipo: z.literal('texto'), campo: z.enum(['titulo', 'detalle', 'numero', 'dia']).optional(), texto: z.string().max(MAX_TEXTO_CAPA, `Un texto pasa de ${MAX_TEXTO_CAPA} letras.`),
      tam: n(8, 1200), letra: z.enum(lista(LETRAS)), peso: z.union([z.literal(400), z.literal(500), z.literal(600), z.literal(700), z.literal(800)]), cursiva: z.boolean().optional(),
      linea: n(0.6, 2), espacio: n(-0.2, 0.5), color: tinta, alinear: z.enum(['left', 'center', 'right']), vertical: z.enum(['top', 'middle', 'bottom']), ajustar: z.boolean().optional(), mano: z.boolean().optional(),
      mayus: z.boolean().optional(), opacidad, sombra: opacidad, contorno: borde, caja: z.strictObject({ color: tinta, opacidad: n(0, 1), radio: n(0, 1) }).optional(),
    }),
    z.strictObject({ ...caja, tipo: z.literal('foto'), src: z.string().max(500).refine(propio, 'Esa foto no es de la web.').nullable(), fx: n(0, 1), fy: n(0, 1), zoom: n(0.05, MAX_ZOOM), radio: opacidad, borde, opacidad, brillo: n(-1, 1).optional(), contraste: n(-1, 1).optional(), gris: z.boolean().optional(), tinte: opacidad, desenfoque: opacidad, imagen: z.boolean().optional() }),
    z.strictObject({ ...caja, tipo: z.literal('velo'), pasos: z.array(z.tuple([n(0, 1), n(0, 1)])).min(2).max(6), fuerza: n(0, 2).optional() }),
    z.strictObject({ ...caja, tipo: z.literal('forma'), color: tinta, circulo: z.boolean().optional(), radio: opacidad, opacidad, borde }),
    z.strictObject({ ...caja, tipo: z.literal('logo'), cual: z.string().regex(/^[\w-]{1,24}$/).optional(), version: z.enum(['color', 'blanco', 'negro', 'letras']).optional(), opacidad }),
  ])).min(1).max(MAX_CAPAS, `Caben ${MAX_CAPAS} capas como máximo.`)
    .refine((c) => c.filter((x) => x.tipo === 'foto').length <= MAX_FOTOS_HOJA, `Caben ${MAX_FOTOS_HOJA} fotos por diseño.`),
});
/** El diseño de una publicación: sus fotos son temporales. */
export const esquemaHoja = hoja(esArchivoIG).transform((h) => alDia<Hoja>(h as Parameters<typeof alDia<Hoja>>[0]));
/** Una plantilla se queda: sus fotos no pueden ser temporales. */
export const esquemaPlantilla = hoja(esArchivoPropio).extend({ nombre: z.string().trim().min(1, 'Ponle un nombre a la plantilla.').max(MAX_NOMBRE, `El nombre pasa de ${MAX_NOMBRE} letras.`) });

export const MAX_GUARDADAS = 60;

/** null: falta crear la tabla en la base de datos. */
export async function leerPlantillas(yo: Persona): Promise<Guardada[] | null> {
  const { data, error } = await (await clienteSesion()).from('plantillas').select('id, nombre, datos, creado_por, perfiles(nombre)').order('creada', { ascending: false }).limit(MAX_GUARDADAS);
  if (error?.code === 'PGRST205') return null;
  if (error) throw new Error('No se pudieron leer las plantillas.');
  return data.flatMap((f) => {
    const p = esquemaPlantilla.safeParse({ ...(f.datos as object), nombre: f.nombre });
    return p.success ? [{ id: f.id as number, nombre: f.nombre as string, plantilla: alDia<Plantilla>(p.data as Parameters<typeof alDia<Plantilla>>[0]), mia: f.creado_por === yo.id, autor: (f.perfiles as unknown as { nombre: string } | null)?.nombre ?? null }] : [];
  });
}
