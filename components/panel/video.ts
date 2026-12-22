import { ALL_FORMATS, BlobSource, BufferTarget, canEncodeVideo, Conversion, Input, Mp4OutputFormat, Output, Quality } from 'mediabunny';
import type { Corte } from './subir';

/* Recorta y comprime el video en el navegador de quien lo sube: no cuesta servidor y el original nunca sale de su equipo.
   Este archivo se carga solo cuando alguien elige un video. */

const ANCHO = 720, ALTO = 960, CUADROS = 30, BITS = 1_600_000, PESO = 4 * 1024 * 1024;

const abrir = (archivo: Blob) => new Input({ source: new BlobSource(archivo), formats: ALL_FORMATS });

/** Si este navegador puede leer el video y crear uno nuevo. */
export async function sePuedeConvertir(archivo: Blob) {
  if (typeof VideoEncoder === 'undefined') return false;
  const entrada = abrir(archivo);
  try {
    const pista = await entrada.getPrimaryVideoTrack();
    return !!pista && (await pista.canDecode()) && (await canEncodeVideo('avc', { width: ANCHO, height: ALTO, quality: new Quality({ bitrate: BITS }) }));
  } catch { return false; } finally { entrada.dispose(); }
}

export type Tramo = { desde: number; dura: number; corte: Corte };

/** MP4 vertical de 720 × 960 como máximo, sin sonido y sin los datos ocultos del celular. */
export async function convertir(archivo: Blob, tramo: Tramo, avance: (parte: number) => void): Promise<Blob> {
  let mp4: Blob, bits = BITS, vueltas = 0;
  // algunos equipos no respetan la calidad pedida: si pesa de más, se repite con menos
  do {
    mp4 = await intento(archivo, tramo, bits, avance);
    bits = Math.max(400_000, bits * Math.min(0.6, (PESO / mp4.size) * 0.85));
  } while (mp4.size > PESO && ++vueltas < 3);
  return mp4;
}

async function intento(archivo: Blob, { desde, dura, corte }: Tramo, bits: number, avance: (parte: number) => void): Promise<Blob> {
  const entrada = abrir(archivo);
  try {
    const pista = await entrada.getPrimaryVideoTrack();
    if (!pista) throw new Error('sin video');
    const ritmo = (await pista.computePacketStats(90)).averagePacketRate;
    const escala = Math.min(1, ANCHO / corte.ancho), par = (n: number) => Math.max(2, Math.round((n * escala) / 2) * 2);
    const destino = new BufferTarget();
    const conversion = await Conversion.init({
      input: entrada,
      output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: destino }),
      tracks: 'primary',
      trim: { start: desde, end: desde + dura },
      copy: false,
      tags: {},
      audio: { discard: true },
      video: {
        codec: 'avc', quality: new Quality({ bitrate: bits }), fit: 'cover', width: par(corte.ancho), height: par(corte.alto), allowTransformationMetadata: false,
        crop: { left: Math.round(corte.x), top: Math.round(corte.y), width: Math.floor(corte.ancho), height: Math.floor(corte.alto) },
        ...(ritmo > CUADROS + 1 && { frameRate: CUADROS }),
      },
      showWarnings: false,
    });
    if (!conversion.isValid) throw new Error('no se puede convertir');
    conversion.onProgress = avance;
    await conversion.execute();
    return new Blob([destino.buffer!], { type: 'video/mp4' });
  } finally { entrada.dispose(); }
}
