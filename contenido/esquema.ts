import { z } from 'zod';
import { dias, esFecha } from './actividades';
import { seLee, type Color } from './colores';
import { ESTILOS, MAX_DETALLE, MAX_TITULO_DISENO, MAX_ZOOM } from './diseno';
import { CUBO_IG } from './instagram';
import { MAX_FRASES } from './frases';
import { MAX_LOGOS, MAX_NOMBRE_LOGO } from './logo';
import { MAX_SUBTITULO, MAX_TITULO } from './portada';
import { MAX_REDES, nombreRed, NOMBRES_REDES } from './redes';
import { claves, nombreZona, TEXTOS, zonas, type Zona } from './textos';
import { MAX_ACTIVIDADES, MAX_DIAS_ACTIVIDAD, MAX_MINISTERIOS, MIN_MINISTERIOS, type Contenido } from './tipos';

/* Reglas del contenido. Se comprueban al guardar y también al leer: nada que no las cumpla llega a la web. */

const ALMACEN = process.env.SUPABASE_URL ? `${process.env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/` : null;
const estaEn = (cubo: string, ruta: string) => !!ALMACEN && ruta.startsWith(`${ALMACEN}${cubo}/`) && /^[\w-]+\.(webp|jpg|png|mp4|mov|webm)$/.test(ruta.slice(ALMACEN.length + cubo.length + 1));

/** Solo archivos de la propia web o subidos desde el panel. */
export const esArchivoPropio = (ruta: string) =>
  /^\/(img|video)\/[\w./-]+$/.test(ruta) && !ruta.includes('..')
    ? true
    : estaEn('medios', ruta);
/** También los temporales de Instagram. Nunca para el contenido de la web: esos archivos se borran. */
export const esArchivoIG = (ruta: string) => esArchivoPropio(ruta) || estaEn(CUBO_IG, ruta);

const texto = (max: number, nombre: string) =>
  z.string().trim().min(1, `Falta ${nombre}.`).max(max, `${nombre[0].toUpperCase()}${nombre.slice(1)} pasa de ${max} letras.`);
const archivo = z.string().max(500).refine(esArchivoPropio, 'Ese archivo no es de la web.');
const srcSet = z.string().max(1500).refine(
  (s) => s.split(', ').every((p) => { const [ruta, ancho, ...resto] = p.split(' '); return !resto.length && /^\d+w$/.test(ancho ?? '') && esArchivoPropio(ruta); }),
  'Los tamaños de la foto no son válidos.',
);
const medida = z.number().int().min(1).max(10000);
const alt = z.string().trim().max(160, 'La descripción de la foto pasa de 160 letras.');

/** Un diseño de Instagram como se guardaba antes del editor de capas. La fecha solo la usa el estilo que la muestra. */
export const esquemaDiseno = z.strictObject({
  estilo: z.enum(ESTILOS.map((e) => e.id)), color: z.string().regex(/^#[0-9a-f]{6}$/),
  titulo: z.string().max(MAX_TITULO_DISENO), detalle: z.string().max(MAX_DETALLE),
  fecha: z.strictObject({ numero: z.string().max(2), dia: z.string().max(40) }).optional(),
  foto: z.string().max(500).refine(esArchivoIG, 'Ese archivo no es de la web.').nullable(), x: z.number().min(0).max(1), y: z.number().min(0).max(1), zoom: z.number().min(0.1).max(MAX_ZOOM),
});

export const esquemaFoto = z.strictObject({ src: archivo, alt, ancho: medida, alto: medida, srcSet: srcSet.optional() });
const video = z.strictObject({ video: archivo, poster: archivo, alt });
const foto = esquemaFoto;
const medio = z.union([foto, video]);
const porcentaje = z.string().regex(/^(100|\d{1,2})%$/);
const lista = (nombre: string) => z.array(texto(120, 'cada renglón')).min(1, `Falta ${nombre}.`).max(40, 'Caben 40 renglones como máximo.');

const textos = z.object(Object.fromEntries(claves.map((k) => {
  const { nombre, max, opcional } = TEXTOS[k], regla = opcional ? z.string().trim().max(max, `«${nombre}» pasa de ${max} letras.`) : texto(max, `«${nombre}»`);
  return [k, (k === 'instagram' ? regla.refine((v) => /^https:\/\/(www\.)?instagram\.com\/[\w.]+\/?(\?[\w=&%.-]*)?$/.test(v), 'La dirección de Instagram tiene que empezar con https://www.instagram.com/') : regla).optional()];
})));
const nombres = z.object(Object.fromEntries(zonas.map((k) => [k, z.string().trim().max(24, 'El nombre pasa de 24 letras.').optional()])));

export const esquemaFrase = z.strictObject({ texto: texto(180, 'la frase'), ref: texto(40, 'la cita').optional() });

const reunion = z.strictObject({
  dia: z.enum(['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']),
  diaSemana: z.number().int().min(0).max(6),
  minutos: z.number().int().min(0).max(1439),
  nombre: texto(40, 'el nombre de la reunión'),
  hora: z.string().max(12),
  foto: archivo,
});

const dia = z.string().refine(esFecha, 'Una fecha no es válida.');
const actividad = z.strictObject({
  nombre: texto(60, 'el nombre de la actividad'),
  descripcion: texto(280, 'la descripción'),
  inicio: dia,
  fin: dia.optional(),
  minutos: z.number().int().min(0).max(1439).optional(),
  portada: foto,
})
  .refine((a) => !a.fin || a.fin >= a.inicio, 'La fecha de fin es antes del inicio.')
  .refine((a) => dias(a) <= MAX_DIAS_ACTIVIDAD, `Una actividad dura ${MAX_DIAS_ACTIVIDAD} días como máximo.`);

export const esquemaContenido: z.ZodType<Contenido> = z.strictObject({
  textos: textos.optional(),
  nombres: nombres.optional(),
  portada: z.strictObject({
    titulo: texto(MAX_TITULO, 'el título'), destaca: texto(MAX_TITULO, 'la parte dorada').optional(), subtitulo: texto(MAX_SUBTITULO, 'el subtítulo'),
  }).optional(),
  muro: z.array(z.array(medio).length(3)).length(3)
    .refine((m) => m.flat().filter((x) => 'video' in x).length <= 1, 'La portada lleva un solo video, para que cargue rápido.'),
  frases: z.array(esquemaFrase.extend({ destaca: texto(180, 'la parte en azul').optional() })).min(1, 'Tiene que quedar al menos una frase.').max(MAX_FRASES, `Caben ${MAX_FRASES} frases como máximo.`).optional(),
  frase: esquemaFrase.optional(),
  paneles: z.array(z.strictObject({
    titulo: texto(40, 'el título'), texto: texto(180, 'el texto'), ref: texto(40, 'la cita'), foto,
  })).length(3),
  reuniones: z.array(reunion).min(1, 'Tiene que quedar al menos una reunión.').max(7)
    .refine((r) => new Set(r.map((x) => x.diaSemana)).size === r.length, 'Hay dos reuniones el mismo día.'),
  ministerios: z.array(z.strictObject({
    nombre: texto(20, 'el nombre'),
    color: z.string().regex(/^(jov|ado|dan|eva|nin|#[0-9a-f]{6})$/, 'Ese color no es válido.').transform((c) => c as Color)
      .refine(seLee, 'Sobre ese color el texto no se lee bien. Elige otro.'),
    lado: z.enum(['izq', 'der', 'aba', 'arr']),
    descripcion: texto(160, 'la descripción'),
    resumen: texto(110, 'el resumen').optional(),
    cita: z.strictObject({ texto: texto(120, 'el versículo'), ref: texto(40, 'la cita') }),
    encuadre: z.strictObject({ x: porcentaje, y: porcentaje }),
    medios: z.tuple([foto], medio).refine((m) => m.length <= 5, 'Cada ministerio lleva cinco como máximo.'),
  })).min(MIN_MINISTERIOS, `Tienen que quedar al menos ${MIN_MINISTERIOS} ministerios.`).max(MAX_MINISTERIOS, `Caben ${MAX_MINISTERIOS} ministerios como máximo.`)
    .refine((m) => new Set(m.map((x) => x.nombre.toLowerCase())).size === m.length, 'Hay dos ministerios con el mismo nombre.'),
  logo: foto.optional(),
  logos: z.array(z.strictObject({ id: z.string().regex(/^[\w-]{1,24}$/), nombre: texto(MAX_NOMBRE_LOGO, 'el nombre de una versión del logo'), foto, oscuro: z.literal(true).optional() }))
    .max(MAX_LOGOS, `Caben ${MAX_LOGOS} versiones del logo como máximo.`).optional(),
  redes: z.array(z.string().trim().max(200, 'La dirección de la red pasa de 200 letras.').refine((u) => nombreRed(u) !== null, `Esa dirección no es de una red conocida: ${NOMBRES_REDES.join(', ')}.`))
    .max(MAX_REDES, `Caben ${MAX_REDES} redes como máximo.`).refine((l) => new Set(l).size === l.length, 'Hay una red repetida.').optional(),
  familia: z.strictObject({ grande: foto, pequena: foto }),
  actividades: z.array(actividad).max(MAX_ACTIVIDADES, `Caben ${MAX_ACTIVIDADES} actividades como máximo. Quita las terminadas.`)
    .refine((l) => new Set(l.map((a) => `${a.nombre.trim().toLowerCase()} ${a.inicio}`)).size === l.length, 'Hay dos actividades con el mismo nombre el mismo día.')
    .optional(),
  fe: z.strictObject({ foto, valores: lista('la primera lista'), credo: lista('la segunda lista'), principios: lista('la tercera lista') }),
});

/** El primer problema, en palabras que entienda quien edita. */
export function primerError(error: z.ZodError, contenido?: Pick<Contenido, 'nombres'>): string {
  const { path, message } = error.issues[0];
  const [campo, clave] = path.map(String), otras: Record<string, Zona> = { portada: 'muro', frases: 'frase', logo: 'menu', logos: 'menu', redes: 'menu' };
  const zona = campo === 'textos' ? claves.find((k) => k === clave) && TEXTOS[clave as (typeof claves)[number]].zona : otras[campo] ?? zonas.find((z) => z === campo);
  return `${zona ? nombreZona(contenido, zona) : 'Contenido'}: ${message}`;
}
