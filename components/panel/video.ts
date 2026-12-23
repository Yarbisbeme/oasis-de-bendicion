import { ALL_FORMATS, BlobSource, BufferTarget, canEncodeAudio, canEncodeVideo, Conversion, Input, Mp4OutputFormat, Output, Quality } from 'mediabunny';
import type { Corte } from './subir';

/* Recorta y comprime el video en el navegador de quien lo sube: no cuesta servidor y el original nunca sale de su equipo.
   Este archivo se carga solo cuando alguien elige un video. */

const ANCHO = 720, ALTO = 960, CUADROS = 30, BITS = 1_600_000, PESO = 4 * 1024 * 1024;
/** El almacén acepta hasta 8 MB por archivo: la calidad se reparte según lo que dure. */
const REEL = { ancho: 1080, peso: 7.6 * 1024 * 1024, bits: 6_000_000, sonido: 128_000 };

const abrir = (archivo: Blob) => new Input({ source: new BlobSource(archivo), formats: ALL_FORMATS });

/** Si este navegador puede leer el video y crear uno nuevo. */
export async function sePuedeConvertir(archivo: Blob, conSonido?: boolean) {
  if (typeof VideoEncoder === 'undefined') return false;
  const entrada = abrir(archivo);
  try {
    const pista = await entrada.getPrimaryVideoTrack();
    const audio = conSonido ? await entrada.getPrimaryAudioTrack() : null;
    if (audio && !((await audio.canDecode()) && (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, quality: new Quality({ bitrate: REEL.sonido }) })))) return false;
    return !!pista && (await pista.canDecode()) && (await canEncodeVideo('avc', { width: ANCHO, height: ALTO, quality: new Quality({ bitrate: BITS }) }));
  } catch { return false; } finally { entrada.dispose(); }
}

export type Tramo = { desde: number; dura: number; corte: Corte };

/** MP4 vertical sin los datos ocultos del celular. Para la web, de 720 × 960 como máximo y sin sonido; para Instagram, con sonido. */
export async function convertir(archivo: Blob, tramo: Tramo, avance: (parte: number) => void, reel = false): Promise<Blob> {
  const tope = reel ? REEL.peso : PESO;
  let mp4: Blob, bits = reel ? Math.min(REEL.bits, (REEL.peso * 8 * 0.92) / tramo.dura - REEL.sonido) : BITS, vueltas = 0;
  // algunos equipos no respetan la calidad pedida: si pesa de más, se repite con menos
  do {
    mp4 = await intento(archivo, tramo, bits, avance, reel);
    bits = Math.max(400_000, bits * Math.min(reel ? 0.85 : 0.6, (tope / mp4.size) * 0.85));
  } while (mp4.size > tope && ++vueltas < 3);
  return mp4;
}

async function intento(archivo: Blob, { desde, dura, corte }: Tramo, bits: number, avance: (parte: number) => void, reel: boolean): Promise<Blob> {
  const entrada = abrir(archivo);
  try {
    const pista = await entrada.getPrimaryVideoTrack();
    if (!pista) throw new Error('sin video');
    const ritmo = (await pista.computePacketStats(90)).averagePacketRate;
    // con pocos bits se ve mejor un cuadro más pequeño
    const escala = Math.min(1, (!reel ? ANCHO : bits > 2_500_000 ? REEL.ancho : ANCHO) / corte.ancho), par = (n: number) => Math.max(2, Math.round((n * escala) / 2) * 2);
    const destino = new BufferTarget();
    const conversion = await Conversion.init({
      input: entrada,
      output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: destino }),
      tracks: 'primary',
      trim: { start: desde, end: desde + dura },
      copy: false,
      tags: {},
      audio: reel ? { codec: 'aac', numberOfChannels: 2, sampleRate: 48000, quality: new Quality({ bitrate: REEL.sonido }) } : { discard: true },
      video: {
        codec: 'avc', quality: new Quality({ bitrate: Math.round(bits) }), fit: 'cover', width: par(corte.ancho), height: par(corte.alto), allowTransformationMetadata: false,
        crop: { left: Math.round(corte.x), top: Math.round(corte.y), width: Math.floor(corte.ancho), height: Math.floor(corte.alto) },
        // Instagram pide entre 23 y 60 cuadros por segundo
        ...((ritmo > CUADROS + 1 || (reel && ritmo < 24)) && { frameRate: CUADROS }),
      },
      showWarnings: false,
    });
    if (!conversion.isValid) throw new Error('no se puede convertir');
    if (reel && conversion.discardedTracks.some((d) => d.track.type === 'audio')) throw new Error('se perdería el sonido');
    conversion.onProgress = avance;
    await conversion.execute();
    return new Blob([destino.buffer!], { type: 'video/mp4' });
  } finally { entrada.dispose(); }
}
