/* Lo que admite Instagram en una publicación: https://developers.facebook.com/docs/instagram-platform/content-publishing */

import type { Hoja } from './plantillas';

/** "historia" sale en Historias y va sola. "diseno" es con qué se hizo, para poder cambiarla. "mini" es lo único que queda después de publicar. */
export type FotoIG = { foto: string; alt: string; historia?: true; diseno?: Hoja; mini?: string };
/** "base" es la foto a la que se le puso música: con ella se puede cambiar o quitar. */
export type VideoIG = { video: string; poster: string; historia?: true; mini?: string; base?: Omit<FotoIG, 'historia' | 'mini'> };
export type MedioIG = FotoIG | VideoIG;
export const esVideoIG = (m: MedioIG): m is VideoIG => 'video' in m;
/** La imagen con que se reconoce en las listas. */
export const portadaDe = (m: MedioIG) => m.mini ?? (esVideoIG(m) ? m.poster : m.foto);
/** Los archivos de Instagram van aparte de los de la web: se borran cuando la publicación sale o se quita. */
export const CUBO_IG = 'instagram';
export const esTemporal = (ruta: string) => ruta.includes(`/storage/v1/object/public/${CUBO_IG}/`);
export const esHistoria = (medios: MedioIG[]) => medios.some((m) => m.historia);

export type Formato = 'publicacion' | 'historia' | 'reel';
/** Instagram publica como reel todos los videos que no son historias. */
export const formatoDe = (medios: MedioIG[]): Formato => (esHistoria(medios) ? 'historia' : medios.some(esVideoIG) ? 'reel' : 'publicacion');

export const MAX_TEXTO = 2200, MAX_ETIQUETAS = 30, BUENAS_ETIQUETAS = 5, MAX_MENCIONES = 20, MAX_FOTOS = 10, MAX_ALT = 160;
export const RAZON_VIDEO = 9 / 16;

const cuenta = (t: string, signo: string) => t.match(new RegExp(`(^|[^\\p{L}\\p{N}_])${signo}[\\p{L}\\p{N}_]`, 'gu'))?.length ?? 0;
/** Instagram acepta hasta 30, pero hoy llega más lejos lo que lleva pocas y bien elegidas. */
export const etiquetasEn = (texto: string) => cuenta(texto, '#');

/** Qué le falta a la publicación, o null si está lista. */
export function problema(texto: string, medios: MedioIG[]) {
  if (!medios.length) return 'Agrega una foto o un video.';
  // en una historia no hay texto aparte: el que tenga va dentro del diseño
  if (esHistoria(medios)) return medios.length > 1 ? 'La historia va sola.' : null;
  if (medios.some(esVideoIG) && medios.length > 1) return 'El video va solo, sin fotos.';
  if (medios.length > MAX_FOTOS) return `Caben ${MAX_FOTOS} fotos como máximo.`;
  return problemaTexto(texto);
}

/** Lo que Instagram no acepta en el texto, o null si cabe. */
export function problemaTexto(texto: string) {
  if (texto.trim().length > MAX_TEXTO) return `El texto pasa de ${MAX_TEXTO} letras.`;
  if (cuenta(texto, '#') > MAX_ETIQUETAS) return `Instagram acepta hasta ${MAX_ETIQUETAS} etiquetas con #.`;
  if (cuenta(texto, '@') > MAX_MENCIONES) return `Instagram acepta hasta ${MAX_MENCIONES} menciones con @.`;
  return null;
}

/** Más largo perdería calidad: el almacén acepta hasta 8 MB por archivo. */
export const SEGUNDOS_VIDEO = 45;
