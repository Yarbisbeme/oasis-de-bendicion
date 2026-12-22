import { z } from 'zod';
import type { Contenido } from './tipos';

/* Reglas del contenido. Se comprueban al guardar y también al leer: nada que no las cumpla llega a la web. */

const MEDIOS = process.env.SUPABASE_URL ? `${process.env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/medios/` : null;

/** Solo archivos de la propia web o subidos desde el panel. */
export const esArchivoPropio = (ruta: string) =>
  /^\/(img|video)\/[\w./-]+$/.test(ruta) && !ruta.includes('..')
    ? true
    : !!MEDIOS && ruta.startsWith(MEDIOS) && /^[\w-]+\.(webp|jpg|mp4|mov|webm)$/.test(ruta.slice(MEDIOS.length));

const texto = (max: number, nombre: string) =>
  z.string().trim().min(1, `Falta ${nombre}.`).max(max, `${nombre[0].toUpperCase()}${nombre.slice(1)} pasa de ${max} letras.`);
const archivo = z.string().max(500).refine(esArchivoPropio, 'Ese archivo no es de la web.');
const srcSet = z.string().max(1500).refine(
  (s) => s.split(', ').every((p) => { const [ruta, ancho, ...resto] = p.split(' '); return !resto.length && /^\d+w$/.test(ancho ?? '') && esArchivoPropio(ruta); }),
  'Los tamaños de la foto no son válidos.',
);
const medida = z.number().int().min(1).max(10000);
const alt = z.string().trim().max(160, 'La descripción de la foto pasa de 160 letras.');

export const esquemaFoto = z.strictObject({ src: archivo, alt, ancho: medida, alto: medida, srcSet: srcSet.optional() });
const video = z.strictObject({ video: archivo, poster: archivo, alt });
const foto = esquemaFoto;
const medio = z.union([foto, video]);
const porcentaje = z.string().regex(/^(100|\d{1,2})%$/);
const lista = z.array(texto(120, 'el texto')).min(1).max(40);

export const esquemaFrase = z.strictObject({ texto: texto(180, 'la frase'), ref: texto(40, 'la cita').optional() });

const reunion = z.strictObject({
  dia: z.enum(['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']),
  diaSemana: z.number().int().min(0).max(6),
  minutos: z.number().int().min(0).max(1439),
  nombre: texto(40, 'el nombre de la reunión'),
  hora: z.string().max(12),
  foto: archivo,
});

export const esquemaContenido: z.ZodType<Contenido> = z.strictObject({
  muro: z.array(z.array(medio).length(3)).length(3)
    .refine((m) => m.flat().filter((x) => 'video' in x).length <= 1, 'La portada lleva un solo video, para que cargue rápido.'),
  frase: esquemaFrase.optional(),
  paneles: z.array(z.strictObject({
    titulo: texto(40, 'el título'), texto: texto(180, 'el texto'), ref: texto(40, 'la cita'), foto,
  })).length(3),
  reuniones: z.array(reunion).min(1, 'Tiene que quedar al menos una reunión.').max(7)
    .refine((r) => new Set(r.map((x) => x.diaSemana)).size === r.length, 'Hay dos reuniones el mismo día.'),
  ministerios: z.array(z.strictObject({
    nombre: texto(20, 'el nombre'),
    color: z.enum(['jov', 'ado', 'dan', 'eva', 'nin']),
    lado: z.enum(['izq', 'der', 'aba', 'arr']),
    descripcion: texto(160, 'la descripción'),
    resumen: texto(110, 'el resumen').optional(),
    cita: z.strictObject({ texto: texto(120, 'el versículo'), ref: texto(40, 'la cita') }),
    encuadre: z.strictObject({ x: porcentaje, y: porcentaje }),
    medios: z.tuple([foto], medio).refine((m) => m.length <= 5, 'Cada ministerio lleva cinco como máximo.'),
  })).length(5),
  familia: z.strictObject({ grande: foto, pequena: foto }),
  fe: z.strictObject({ foto, valores: lista, credo: lista, principios: lista }),
});

/** El primer problema, en palabras que entienda quien edita. */
export function primerError(error: z.ZodError): string {
  const { path, message } = error.issues[0];
  const zona: Record<string, string> = { muro: 'Portada', frase: 'Frase', paneles: 'Invitaciones', reuniones: 'Reuniones', ministerios: 'Ministerios', familia: 'Familia', fe: 'Nuestra fe' };
  return `${zona[String(path[0])] ?? 'Contenido'}: ${message}`;
}
