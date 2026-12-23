import 'server-only';
import { z } from 'zod';
import { MAX_ZOOM } from '@/contenido/diseno';
import { esArchivoIG, esArchivoPropio } from '@/contenido/esquema';
import { MAX_CAPAS, MAX_FOTOS_HOJA, MAX_NOMBRE, MAX_TEXTO_CAPA, type Guardada, type Plantilla } from '@/contenido/plantillas';
import type { Persona } from './sesion';
import { clienteSesion } from './supabase';

/* Las plantillas que guarda el equipo. Las de la iglesia viven en el código (contenido/plantillas.ts). */

const n = (min: number, max: number) => z.number().finite().min(min).max(max);
const color = z.custom<`#${string}`>((v) => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v), 'Ese color no es válido.');
const ajuste = z.strictObject({ x: n(-2000, 3000).optional(), y: n(-2000, 4000).optional(), w: n(4, 4000).optional(), h: n(4, 5000).optional(), tam: n(8, 1200).optional() });
const caja = {
  id: z.string().regex(/^[\w-]{1,24}$/), x: n(-2000, 3000), y: n(-2000, 4000), w: n(4, 4000), h: n(4, 5000), ancla: z.enum(['arriba', 'abajo', 'escala', 'sigue']), giro: n(-360, 360).optional(),
  por: z.strictObject({ post: ajuste.optional(), historia: ajuste.optional(), cuadro: ajuste.optional(), hoja: ajuste.optional() }).optional(),
};
const tinta = z.union([z.enum(['texto', 'acento', 'fondo']), color]);

/** Lo que se acepta al guardar y al leer: nada raro llega al editor. "propio": de dónde pueden ser las fotos. */
const hoja = (propio: (ruta: string) => boolean) => z.strictObject({
  fondo: color,
  capas: z.array(z.discriminatedUnion('tipo', [
    z.strictObject({
      ...caja, tipo: z.literal('texto'), campo: z.enum(['titulo', 'detalle', 'numero', 'dia']).optional(), texto: z.string().max(MAX_TEXTO_CAPA, `Un texto pasa de ${MAX_TEXTO_CAPA} letras.`),
      tam: n(8, 1200), letra: z.enum(['titulo', 'serif']), peso: z.union([z.literal(400), z.literal(500), z.literal(600), z.literal(700), z.literal(800)]), cursiva: z.boolean().optional(),
      linea: n(0.6, 2), espacio: n(-0.2, 0.5), color: tinta, alinear: z.enum(['left', 'center', 'right']), vertical: z.enum(['top', 'middle', 'bottom']), ajustar: z.boolean().optional(), mano: z.boolean().optional(),
    }),
    z.strictObject({ ...caja, tipo: z.literal('foto'), src: z.string().max(500).refine(propio, 'Esa foto no es de la web.').nullable(), fx: n(0, 1), fy: n(0, 1), zoom: n(0.05, MAX_ZOOM) }),
    z.strictObject({ ...caja, tipo: z.literal('velo'), pasos: z.array(z.tuple([n(0, 1), n(0, 1)])).min(2).max(6) }),
    z.strictObject({ ...caja, tipo: z.literal('forma'), color: tinta }),
    z.strictObject({ ...caja, tipo: z.literal('logo') }),
  ])).min(1).max(MAX_CAPAS, `Caben ${MAX_CAPAS} capas como máximo.`)
    .refine((c) => c.filter((x) => x.tipo === 'foto').length <= MAX_FOTOS_HOJA, `Caben ${MAX_FOTOS_HOJA} fotos por diseño.`),
});
/** El diseño de una publicación: sus fotos son temporales. */
export const esquemaHoja = hoja(esArchivoIG);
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
    return p.success ? [{ id: f.id as number, nombre: f.nombre as string, plantilla: p.data as Plantilla, mia: f.creado_por === yo.id, autor: (f.perfiles as unknown as { nombre: string } | null)?.nombre ?? null }] : [];
  });
}
