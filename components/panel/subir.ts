import { prepararSubida } from '@/app/(panel)/panel/acciones';
import type { Foto, Video } from '@/contenido/tipos';
import type { Tramo } from './video';

/* Las fotos se preparan en el navegador: salen en varios tamaños, livianas y sin los datos ocultos
   del celular, como el lugar donde se tomaron. Los videos se recortan y comprimen igual (video.ts). */

const ANCHOS = [380, 800, 1200];
/** Lo más que puede pesar cada tamaño. Si se pasa, baja la calidad hasta que quepa. */
const PESO = (ancho: number) => (ancho <= 400 ? 60 : ancho <= 800 ? 170 : 320) * 1024;
/** Con menos píxeles la foto se ve borrosa hasta en un celular. */
export const ANCHO_MINIMO = 480;
/** Lo que puede durar un video en la web. */
export const SEGUNDOS = 12;
const MAX_FOTO = 50 * 1024 * 1024, MAX_ORIGINAL = 1024 ** 3, MAX_SIN_COMPRIMIR = 6 * 1024 * 1024;
export type Avance = (parte: number) => void;
/** Qué parte de la foto original se usa, en píxeles. */
export type Corte = { x: number; y: number; ancho: number; alto: number };

async function lienzo(origen: CanvasImageSource, c: Corte, ancho: number) {
  const l = document.createElement('canvas');
  l.width = ancho;
  l.height = Math.round((ancho * c.alto) / c.ancho);
  const g = l.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(origen, c.x, c.y, c.ancho, c.alto, 0, 0, l.width, l.height);
  const pedir = (tipo: string, calidad: number) => new Promise<Blob | null>((r) => l.toBlob(r, tipo, calidad));
  let blob: Blob | null = null, tipo = 'image/webp';
  for (const calidad of [0.82, 0.74, 0.64, 0.52]) {
    blob = await pedir(tipo, calidad);
    // Safari no sabe crear webp y devuelve otro formato
    if (blob?.type !== tipo) { tipo = 'image/jpeg'; blob = await pedir(tipo, calidad); }
    if (blob && blob.size <= PESO(ancho)) break;
  }
  if (!blob) throw new Error('No se pudo preparar la foto.');
  return { blob, ancho: l.width, alto: l.height };
}

function enviar(destino: string, blob: Blob, avance: Avance) {
  return new Promise<void>((bien, mal) => {
    const x = new XMLHttpRequest();
    x.open('PUT', destino);
    x.setRequestHeader('Content-Type', blob.type);
    x.setRequestHeader('Cache-Control', 'max-age=31536000');
    x.upload.onprogress = (e) => avance(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? bien() : mal(new Error('El archivo no se pudo subir. Inténtalo otra vez.')));
    x.onerror = () => mal(new Error('Se cortó la conexión mientras subía. Inténtalo otra vez.'));
    x.send(blob);
  });
}

async function subirTodos(blobs: Blob[], avance: Avance) {
  const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/webm': 'webm' } as const;
  const r = await prepararSubida(blobs.map((b) => ext[b.type as keyof typeof ext]));
  if (!r.ok) throw new Error(r.error);
  const total = blobs.reduce((s, b) => s + b.size, 0), partes = blobs.map(() => 0);
  await Promise.all(blobs.map((b, i) => enviar(r.archivos[i].destino, b, (p) => {
    partes[i] = p * b.size;
    avance(partes.reduce((s, v) => s + v, 0) / total);
  })));
  return r.archivos.map((a) => a.publica);
}

export async function abrirFoto(archivo: File) {
  if (archivo.size > MAX_FOTO) throw new Error('La foto pasa de 50 MB. Guárdala como JPG e inténtalo otra vez.');
  let foto: ImageBitmap;
  try {
    foto = await createImageBitmap(archivo);
  } catch {
    throw new Error('Ese formato de foto no se puede abrir aquí. Guárdala como JPG e inténtalo otra vez.');
  }
  if (Math.min(foto.width, foto.height * 0.75) >= ANCHO_MINIMO) return foto;
  const medidas = `${foto.width} × ${foto.height}`;
  foto.close();
  throw new Error(`La foto es muy pequeña (${medidas}) y se vería borrosa. Busca la original: las que llegan por WhatsApp pierden calidad.`);
}

export async function subirFoto(foto: ImageBitmap, corte: Corte, alt: string, avance: Avance): Promise<Foto> {
  const anchos = ANCHOS.filter((a) => a < corte.ancho * 0.95);
  if (anchos.length < ANCHOS.length) anchos.push(Math.round(corte.ancho));
  const copias = await Promise.all(anchos.map((a) => lienzo(foto, corte, a)));
  const rutas = await subirTodos(copias.map((c) => c.blob), avance);
  const mayor = copias.at(-1)!;
  return {
    src: rutas.at(-1)!, alt, ancho: mayor.ancho, alto: mayor.alto,
    ...(copias.length > 1 && { srcSet: copias.map((c, i) => `${rutas[i]} ${c.ancho}w`).join(', ') }),
  };
}

/** Borra las coordenadas que el celular guarda dentro del video, sin cambiar su tamaño. Avisa si el formato solo se ve en Apple. */
export function revisarVideo(bytes: Uint8Array) {
  let texto = '';
  let soloApple = false;
  const TROZO = 1 << 20, SOLAPE = 64;
  for (let i = 0; i < bytes.length; i += TROZO) {
    texto = new TextDecoder('latin1').decode(bytes.subarray(i, i + TROZO + SOLAPE));
    if (texto.includes('hvcC')) soloApple = true;
    for (const m of texto.matchAll(/[+-]\d{2}\.\d{2,}[+-]\d{3}\.\d{2,}(?:[+-]\d+(?:\.\d+)?)?/g)) {
      for (let j = 0; j < m[0].length; j++) {
        const b = bytes[i + m.index + j];
        if (b >= 48 && b <= 57) bytes[i + m.index + j] = 48;
      }
    }
  }
  return { soloApple };
}

export type VideoAbierto = { archivo: File; url: string; ancho: number; alto: number; duracion: number };

const cargado = (v: HTMLVideoElement, url: string, evento: 'loadedmetadata' | 'seeked', antes?: () => void) => new Promise<void>((bien, mal) => {
  const no = () => mal(new Error(NO_SE_VE)), reloj = setTimeout(no, 20000);
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.onerror = no;
  if (antes) v.onloadeddata = antes;
  v[evento === 'seeked' ? 'onseeked' : 'onloadedmetadata'] = () => { clearTimeout(reloj); bien(); };
  v.src = url;
});
const NO_SE_VE = 'Este navegador no puede abrir ese video. Prueba desde el celular con que lo grabaste, o guárdalo como MP4.';

/** Devuelve el video listo para recortar, o null si este navegador no sabe comprimirlo pero ya viene liviano. */
export async function abrirVideo(archivo: File): Promise<VideoAbierto | null> {
  if (archivo.size > MAX_ORIGINAL) throw new Error('El video pasa de 1 GB. Recórtalo un poco en el celular antes de subirlo.');
  const v = document.createElement('video'), url = URL.createObjectURL(archivo);
  let sirve = false;
  try {
    await cargado(v, url, 'loadedmetadata');
    if (!v.videoWidth || !Number.isFinite(v.duration)) throw new Error(NO_SE_VE);
    if (await (await import('./video')).sePuedeConvertir(archivo)) {
      sirve = true;
      return { archivo, url, ancho: v.videoWidth, alto: v.videoHeight, duracion: v.duration };
    }
    if (archivo.type !== 'video/mp4' && archivo.type !== 'video/webm') throw new Error(NO_COMPRIME);
    if (archivo.size > MAX_SIN_COMPRIMIR || v.duration > SEGUNDOS + 3) throw new Error(NO_COMPRIME);
    return null;
  } finally {
    v.onerror = null;
    v.removeAttribute('src');
    if (!sirve) URL.revokeObjectURL(url);
  }
}
const NO_COMPRIME = `Este navegador no puede comprimir videos. Usa Chrome, Edge o Safari al día, o sube un MP4 de menos de 6 MB y ${SEGUNDOS} segundos.`;

/** Recorta, comprime y sube. El avance reparte la primera mitad para preparar y la segunda para subir. */
export async function subirTramo(archivo: File, tramo: Tramo, avance: Avance): Promise<Video> {
  let mp4: Blob;
  try {
    mp4 = await (await import('./video')).convertir(archivo, tramo, (p) => avance(p / 2));
  } catch (e) {
    console.warn(e);
    throw new Error('No se pudo preparar el video. Prueba con otro tramo o desde otro equipo.');
  }
  return enviarVideo(mp4, (p) => avance(0.5 + p / 2));
}

/** Para navegadores que no comprimen: sube como está un video que ya es liviano, sin su ubicación. */
export async function subirVideo(archivo: File, avance: Avance): Promise<Video> {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  if (revisarVideo(bytes).soloApple) throw new Error('Este video está en un formato que muchos celulares no pueden ver (HEVC). En el iPhone: Ajustes, Cámara, Formatos, "El más compatible", y grábalo de nuevo.');
  return enviarVideo(new Blob([bytes], { type: archivo.type }), avance);
}

async function enviarVideo(blob: Blob, avance: Avance): Promise<Video> {
  const v = document.createElement('video'), url = URL.createObjectURL(blob);
  try {
    await cargado(v, url, 'seeked', () => { v.currentTime = Math.min(0.5, v.duration / 2 || 0); });
    const corte = { x: 0, y: 0, ancho: v.videoWidth, alto: v.videoHeight };
    const poster = await lienzo(v, corte, Math.min(800, v.videoWidth));
    const [ruta, imagen] = await subirTodos([blob, poster.blob], avance);
    return { video: ruta, poster: imagen, alt: '' };
  } finally {
    v.onerror = null;
    v.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}
