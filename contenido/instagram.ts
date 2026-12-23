/* Lo que admite Instagram en una publicación: https://developers.facebook.com/docs/instagram-platform/content-publishing */

export type FotoIG = { foto: string; alt: string };
export type VideoIG = { video: string; poster: string };
export type MedioIG = FotoIG | VideoIG;
export const esVideoIG = (m: MedioIG): m is VideoIG => 'video' in m;

export const MAX_TEXTO = 2200, MAX_ETIQUETAS = 30, MAX_MENCIONES = 20, MAX_FOTOS = 10, MAX_ALT = 160;
/** Vertical de 4:5, lo más alto que Instagram acepta en una foto. */
export const RAZON_FOTO = 4 / 5;
export const RAZON_VIDEO = 9 / 16;

const cuenta = (t: string, signo: string) => t.match(new RegExp(`(^|[^\\p{L}\\p{N}_])${signo}[\\p{L}\\p{N}_]`, 'gu'))?.length ?? 0;

/** Qué le falta a la publicación, o null si está lista. */
export function problema(texto: string, medios: MedioIG[]) {
  if (!medios.length) return 'Agrega una foto o un video.';
  if (medios.some(esVideoIG) && medios.length > 1) return 'El video va solo, sin fotos.';
  if (medios.length > MAX_FOTOS) return `Caben ${MAX_FOTOS} fotos como máximo.`;
  if (texto.trim().length > MAX_TEXTO) return `El texto pasa de ${MAX_TEXTO} letras.`;
  if (cuenta(texto, '#') > MAX_ETIQUETAS) return `Instagram acepta hasta ${MAX_ETIQUETAS} etiquetas con #.`;
  if (cuenta(texto, '@') > MAX_MENCIONES) return `Instagram acepta hasta ${MAX_MENCIONES} menciones con @.`;
  return null;
}

/** Más largo perdería calidad: el almacén acepta hasta 8 MB por archivo. */
export const SEGUNDOS_VIDEO = 45;
