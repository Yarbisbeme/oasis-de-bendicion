import { prepararSubida } from '@/app/(panel)/panel/acciones';
import type { Foto, Video } from '@/contenido/tipos';

/* Las fotos se preparan en el navegador: salen en varios tamaños, livianas y sin los datos ocultos
   del celular, como el lugar donde se tomaron. Los videos suben como están, sin su ubicación. */

const ANCHOS = [380, 800, 1200];
const MAX_VIDEO = 50 * 1024 * 1024;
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
  let blob = await pedir('image/webp', 0.82);
  // Safari no sabe crear webp y devuelve otro formato
  if (blob?.type !== 'image/webp') blob = await pedir('image/jpeg', 0.84);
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
  const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' } as const;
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
  try {
    return await createImageBitmap(archivo);
  } catch {
    throw new Error('Ese formato de foto no se puede abrir aquí. Guárdala como JPG e inténtalo otra vez.');
  }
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

export async function subirVideo(archivo: File, alt: string, avance: Avance): Promise<Video> {
  if (!['video/mp4', 'video/quicktime', 'video/webm'].includes(archivo.type)) throw new Error('El video tiene que ser MP4 o MOV.');
  if (archivo.size > MAX_VIDEO) throw new Error(`El video pesa ${Math.round(archivo.size / 1048576)} MB y el máximo es 50. Recórtalo a unos segundos.`);
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  if (revisarVideo(bytes).soloApple) throw new Error('Este video está en un formato que muchos celulares no pueden ver (HEVC). En el iPhone: Ajustes, Cámara, Formatos, "El más compatible", y grábalo o expórtalo de nuevo.');
  const limpio = new Blob([bytes], { type: archivo.type });
  const v = document.createElement('video'), url = URL.createObjectURL(limpio);
  try {
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    await new Promise<void>((bien, mal) => {
      const no = () => mal(new Error('Este video no se puede reproducir en la web. Guárdalo como MP4.'));
      const reloj = setTimeout(no, 20000);
      v.onerror = no;
      v.onloadeddata = () => { v.currentTime = Math.min(0.5, v.duration / 2 || 0); };
      v.onseeked = () => { clearTimeout(reloj); bien(); };
      v.src = url;
    });
    const corte = { x: 0, y: 0, ancho: v.videoWidth, alto: v.videoHeight };
    const poster = await lienzo(v, corte, Math.min(800, v.videoWidth));
    const [ruta, imagen] = await subirTodos([limpio, poster.blob], avance);
    return { video: ruta, poster: imagen, alt };
  } finally {
    v.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}
