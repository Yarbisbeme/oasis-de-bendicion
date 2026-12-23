import { ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Input, Mp4OutputFormat, Output, Quality } from 'mediabunny';

/* Junta una foto y un audio en un video vertical, en el navegador: Instagram no deja que un programa le ponga
   su música a una historia, pero un video lleva su propio sonido. Se carga solo cuando alguien elige un audio. */

const ANCHO = 1080, ALTO = 1920, CUADROS = 30, HZ = 48000, SONIDO = 160_000;
/** El almacén acepta hasta 8 MB. Una imagen quieta casi nunca llega. */
const PESO = 7.6 * 1024 * 1024;
/** Para que no empiece ni termine de golpe. */
const ENTRA = 0.15, SALE = 1;

export type Fragmento = { desde: number; dura: number };

const abrir = (archivo: Blob) => new Input({ source: new BlobSource(archivo), formats: ALL_FORMATS });

export async function sePuedeUnir() {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') return false;
  return (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: HZ, quality: new Quality({ bitrate: SONIDO }) }))
    && canEncodeVideo('avc', { width: ANCHO, height: ALTO, quality: new Quality({ bitrate: 2_000_000 }) });
}

/** Cuánto dura el audio, o null si este navegador no lo entiende. También sirve un video: se usa su sonido. */
export async function duracionDe(archivo: Blob) {
  const entrada = abrir(archivo);
  try {
    const pista = await entrada.getPrimaryAudioTrack();
    return pista && (await pista.canDecode()) ? await pista.computeDuration() : null;
  } catch { return null; } finally { entrada.dispose(); }
}

/** Solo lee el fragmento: el archivo puede ser la grabación de un culto entero. */
async function sonido(archivo: Blob, { desde, dura }: Fragmento) {
  const entrada = abrir(archivo);
  try {
    const pista = await entrada.getPrimaryAudioTrack();
    if (!pista) throw new Error('sin sonido');
    const mesa = new OfflineAudioContext(2, Math.ceil(dura * HZ), HZ), volumen = mesa.createGain();
    volumen.connect(mesa.destination);
    volumen.gain.setValueAtTime(0, 0);
    volumen.gain.linearRampToValueAtTime(1, ENTRA);
    volumen.gain.setValueAtTime(1, dura - SALE);
    volumen.gain.linearRampToValueAtTime(0, dura);
    for await (const { buffer, timestamp } of new AudioBufferSink(pista).buffers(desde, desde + dura)) {
      const trozo = mesa.createBufferSource(), cuando = timestamp - desde;
      trozo.buffer = buffer;
      trozo.connect(volumen);
      trozo.start(Math.max(0, cuando), Math.max(0, -cuando));
    }
    return await mesa.startRendering();
  } finally { entrada.dispose(); }
}

export async function unir(foto: HTMLImageElement, archivo: Blob, fragmento: Fragmento, avance: (parte: number) => void): Promise<Blob> {
  const { dura } = fragmento, audio = await sonido(archivo, fragmento);
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO; lienzo.height = ALTO;
  const g = lienzo.getContext('2d')!, k = Math.max(ANCHO / foto.naturalWidth, ALTO / foto.naturalHeight), w = foto.naturalWidth * k, h = foto.naturalHeight * k;
  g.imageSmoothingQuality = 'high';
  g.drawImage(foto, (ANCHO - w) / 2, (ALTO - h) / 2, w, h);

  let bits = Math.min(1_800_000, (PESO * 8 * 0.92) / dura - SONIDO), mp4: Blob, vueltas = 0;
  do {
    const destino = new BufferTarget(), salida = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: destino });
    const imagen = new CanvasSource(lienzo, { codec: 'avc', quality: new Quality({ bitrate: Math.round(bits) }) }), pista = new AudioBufferSource({ codec: 'aac', quality: new Quality({ bitrate: SONIDO }) });
    salida.addVideoTrack(imagen, { frameRate: CUADROS });
    salida.addAudioTrack(pista);
    await salida.start();
    await pista.add(audio);
    pista.close();
    const total = Math.round(dura * CUADROS);
    for (let i = 0; i < total; i++) {
      await imagen.add(i / CUADROS, 1 / CUADROS);
      if (i % 15 === 0) avance(i / total);
    }
    imagen.close();
    await salida.finalize();
    mp4 = new Blob([destino.buffer!], { type: 'video/mp4' });
    bits *= 0.6;
  } while (mp4.size > PESO && ++vueltas < 3);
  return mp4;
}
