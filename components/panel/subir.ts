import { prepararSubida, type Destino } from '@/app/(panel)/panel/acciones';
import { conFuentes, fuentesDe, type Hoja } from '@/contenido/plantillas';
import { esTemporal, esVideoIG, portadaDe, type FotoIG, type MedioIG } from '@/contenido/instagram';
import type { Foto, Video } from '@/contenido/tipos';
import type { Fragmento } from './unir';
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
export type Zona = { x: number; y: number; ancho: number; alto: number };
/** "area" es la foto sin sus bordes vacíos. El corte puede ser más grande que ella: lo que sobra se rellena. */
export type Corte = Zona & { area?: Zona };

/** Dibuja el corte. Donde la foto no llega va ella misma, desenfocada: nunca queda negro. */
export function pintar(g: CanvasRenderingContext2D, origen: CanvasImageSource, c: Corte, ancho: number, alto: number) {
  g.imageSmoothingQuality = 'high';
  const a = c.area ?? c, k = ancho / c.ancho;
  const x = Math.max(c.x, a.x), y = Math.max(c.y, a.y), w = Math.min(c.x + c.ancho, a.x + a.ancho) - x, h = Math.min(c.y + c.alto, a.y + a.alto) - y;
  if (w < c.ancho - 1 || h < c.alto - 1) {
    // achicar y volver a agrandar por pasos: Safari no sabe desenfocar un lienzo
    let previo: CanvasImageSource = origen, de: Zona = a;
    const lleno = Math.min(a.alto, (a.ancho * alto) / ancho), corte = { ancho: (lleno * ancho) / alto, alto: lleno };
    de = { x: a.x + (a.ancho - corte.ancho) / 2, y: a.y + (a.alto - corte.alto) / 2, ...corte };
    for (const n of [160, 40, 12, 36, 110, 330]) {
      const l = document.createElement('canvas');
      l.width = n; l.height = Math.round((n * alto) / ancho);
      const p = l.getContext('2d')!;
      p.imageSmoothingQuality = 'high';
      p.drawImage(previo, de.x, de.y, de.ancho, de.alto, 0, 0, l.width, l.height);
      previo = l; de = { x: 0, y: 0, ancho: l.width, alto: l.height };
    }
    g.drawImage(previo, 0, 0, ancho, alto);
    g.fillStyle = 'rgba(18,19,22,.22)';
    g.fillRect(0, 0, ancho, alto);
  }
  g.drawImage(origen, x, y, w, h, (x - c.x) * k, (y - c.y) * k, w * k, h * k);
}

/** Busca franjas negras o blancas en los bordes, como las de una captura de pantalla. Devuelve la foto sin ellas, o null si no tiene. */
export function sinBordes(foto: ImageBitmap): Zona | null {
  const k = Math.min(1, 240 / Math.max(foto.width, foto.height)), W = Math.round(foto.width * k), H = Math.round(foto.height * k);
  const l = document.createElement('canvas');
  l.width = W; l.height = H;
  const g = l.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(foto, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  const vacia = (n: number, punto: (i: number) => number) => {
    let negros = 0, blancos = 0;
    for (let i = 0; i < n; i++) { const p = punto(i) * 4, max = Math.max(d[p], d[p + 1], d[p + 2]), min = Math.min(d[p], d[p + 1], d[p + 2]); if (max < 22) negros++; else if (min > 247) blancos++; }
    return Math.max(negros, blancos) >= n * 0.985;
  };
  const fila = (y: number) => vacia(W, (i) => y * W + i), columna = (x: number) => vacia(H, (i) => i * W + x);
  let ar = 0, ab = H, iz = 0, de = W;
  while (ar < H * 0.6 && fila(ar)) ar++;
  while (ab > ar + 1 && fila(ab - 1)) ab--;
  while (iz < W * 0.6 && columna(iz)) iz++;
  while (de > iz + 1 && columna(de - 1)) de--;
  // menos de un 2 % no se nota, y si casi todo está vacío no es una franja
  const franja = ar + (H - ab) > H * 0.02 || iz + (W - de) > W * 0.02;
  if (!franja || ab - ar < H * 0.2 || de - iz < W * 0.2) return null;
  // un punto más adentro, para no dejar una línea del borde
  if (ar) ar++; if (ab < H) ab--; if (iz) iz++; if (de < W) de--;
  return { x: iz / k, y: ar / k, ancho: Math.min(foto.width, de / k) - iz / k, alto: Math.min(foto.height, ab / k) - ar / k };
}

/** Trae una foto que ya está en la web, para acomodarla. */
export async function traerFoto({ src, srcSet }: Pick<Foto, 'src' | 'srcSet'>) {
  // de los tamaños que hay, el más grande
  const mayor = srcSet?.split(', ').map((x) => x.split(' ')).sort((a, b) => parseInt(b[1]) - parseInt(a[1]))[0][0] ?? src;
  const r = await fetch(mayor, { cache: 'no-store' });
  if (!r.ok) throw new Error('No se pudo abrir la foto.');
  return createImageBitmap(await r.blob());
}

async function lienzo(origen: CanvasImageSource, c: Corte, ancho: number, jpg?: { peso: number }) {
  const l = document.createElement('canvas');
  l.width = ancho;
  l.height = Math.round((ancho * c.alto) / c.ancho);
  const g = l.getContext('2d')!;
  pintar(g, origen, c, l.width, l.height);
  const pedir = (tipo: string, calidad: number) => new Promise<Blob | null>((r) => l.toBlob(r, tipo, calidad));
  let blob: Blob | null = null, tipo = jpg ? 'image/jpeg' : 'image/webp';
  for (const calidad of jpg ? [0.92, 0.84, 0.74] : [0.82, 0.74, 0.64, 0.52]) {
    blob = await pedir(tipo, calidad);
    // Safari no sabe crear webp y devuelve otro formato
    if (blob?.type !== tipo) { tipo = 'image/jpeg'; blob = await pedir(tipo, calidad); }
    if (blob && blob.size <= (jpg?.peso ?? PESO(ancho))) break;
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

async function subirTodos(blobs: Blob[], avance: Avance, para: Destino = 'web') {
  const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'video/mp4': 'mp4', 'video/webm': 'webm' } as const;
  const r = await prepararSubida(blobs.map((b) => ext[b.type as keyof typeof ext]), para);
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

/** La foto de un diseño, sin los datos ocultos del celular y con el tamaño justo para acercarla. */
export async function prepararOriginal(foto: ImageBitmap) {
  const k = Math.min(1, 2200 / Math.max(foto.width, foto.height)), ancho = Math.round(foto.width * k);
  // con partes transparentes, un JPG las pintaría de negro
  const l = document.createElement('canvas');
  l.width = l.height = 48;
  const g = l.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(foto, 0, 0, 48, 48);
  if (g.getImageData(0, 0, 48, 48).data.some((v, i) => i % 4 === 3 && v < 200)) {
    l.width = ancho; l.height = Math.round(foto.height * k);
    g.imageSmoothingQuality = 'high'; g.drawImage(foto, 0, 0, l.width, l.height);
    return conAlfa(l);
  }
  return (await lienzo(foto, { x: 0, y: 0, ancho: foto.width, alto: foto.height }, ancho, { peso: 3 * 1024 * 1024 })).blob;
}
/** Una plantilla se queda: sus fotos propias pasan al almacén de la web, aunque vengan de una publicación. */
export async function conFotosFijas(h: Hoja): Promise<Hoja> {
  const van = fuentesDe(h).filter((r) => esLocal(r) || esTemporal(r)), ya = new Map<string, string>();
  for (const r of van) ya.set(r, (await subirTodos([await traer(r)], () => {}))[0]);
  return conFuentes(h, (s) => ya.get(s) ?? s);
}

/* ---------- Instagram ----------
   Mientras se arma, todo vive en el navegador con una dirección "blob:". Se sube al guardar, a un cubo temporal. */

const locales = new Set<string>();
export const esLocal = (ruta?: string | null): ruta is string => !!ruta?.startsWith('blob:');
export function urlLocal(b: Blob) { const u = URL.createObjectURL(b); locales.add(u); return u; }
/** Libera la memoria al salir de la página. */
export const soltarLocales = () => { locales.forEach((u) => URL.revokeObjectURL(u)); locales.clear(); };
const traer = async (ruta: string) => {
  const r = await fetch(ruta, { cache: 'no-store' });
  if (!r.ok) throw new Error('No se pudo abrir la foto.');
  return r.blob();
};

async function miniatura(ruta: string) {
  const foto = await createImageBitmap(await traer(ruta));
  try { return (await lienzo(foto, { x: 0, y: 0, ancho: foto.width, alto: foto.height }, Math.min(320, foto.width))).blob; } finally { foto.close(); }
}

/** Sube lo que todavía está solo en este navegador y devuelve los medios con sus direcciones. La primera lleva la miniatura de las listas. */
export async function subirTemporales(medios: MedioIG[], avance: Avance): Promise<MedioIG[]> {
  const mini = medios[0].mini ?? urlLocal(await miniatura(portadaDe(medios[0])));
  const rutasDe = (f?: Omit<FotoIG, 'historia' | 'mini'>) => (f ? [f.foto, ...(f.diseno ? fuentesDe(f.diseno) : [])] : []);
  const lista = medios.map(({ mini: _, ...m }, i): MedioIG => (i ? m : { ...m, mini }));
  const nuevas = [...new Set(lista.flatMap((m) => [m.mini, ...(esVideoIG(m) ? [m.video, m.poster, ...rutasDe(m.base)] : rutasDe(m))]).filter(esLocal))];
  if (!nuevas.length) return lista;
  const rutas = await subirTodos(await Promise.all(nuevas.map(traer)), avance, 'instagram'), ya = new Map(nuevas.map((u, i) => [u, rutas[i]]));
  const de = (u: string) => ya.get(u) ?? u;
  const foto = (f: Omit<FotoIG, 'historia' | 'mini'>) => ({ foto: de(f.foto), ...(f.diseno && { diseno: conFuentes(f.diseno, de) }) });
  return lista.map((m) => ({
    ...m, ...(m.mini && { mini: de(m.mini) }),
    ...(esVideoIG(m) ? { video: de(m.video), poster: de(m.poster), ...(m.base && { base: { ...m.base, ...foto(m.base) } }) } : foto(m)),
  }));
}

/** La misma foto, sin el diseño encima, con la forma y los tamaños de la portada de la web. "x" e "y": qué punto manda, de 0 a 1. */
export async function subirParaWeb(ruta: string, x: number, y: number, alt: string): Promise<Foto> {
  const foto = await createImageBitmap(await traer(ruta));
  try {
    const a = sinBordes(foto) ?? { x: 0, y: 0, ancho: foto.width, alto: foto.height }, ancho = Math.min(a.ancho, a.alto * 0.75), alto = ancho / 0.75;
    return await subirFoto(foto, { x: a.x + (a.ancho - ancho) * x, y: a.y + (a.alto - alto) * y, ancho, alto }, alt, () => {});
  } finally { foto.close(); }
}

/** Guarda la transparencia. Safari no sabe crear webp: ahí sale un PNG. */
async function conAlfa(l: HTMLCanvasElement) {
  const pedir = (tipo: string) => new Promise<Blob | null>((r) => l.toBlob(r, tipo, 0.92));
  let b = await pedir('image/webp');
  if (b?.type !== 'image/webp') b = await pedir('image/png');
  if (!b) throw new Error('No se pudo preparar la imagen.');
  return b;
}

/** Abre un PNG, un SVG o cualquier imagen en un lienzo, con su transparencia. */
async function abrirEnLienzo(archivo: File, tope: number) {
  const url = URL.createObjectURL(archivo), img = new Image();
  try {
    img.src = url;
    await img.decode().catch(() => { throw new Error('Ese archivo no se puede abrir aquí. Guárdalo como PNG e inténtalo otra vez.'); });
    const W0 = img.naturalWidth || 600, H0 = img.naturalHeight || 600, k = Math.min(archivo.type === 'image/svg+xml' ? 9 : 1, tope / Math.max(W0, H0)), l = document.createElement('canvas');
    l.width = Math.max(1, Math.round(W0 * k)); l.height = Math.max(1, Math.round(H0 * k));
    l.getContext('2d', { willReadFrequently: true })!.drawImage(img, 0, 0, l.width, l.height);
    return l;
  } finally { URL.revokeObjectURL(url); }
}

/** Una imagen para poner encima de un diseño: un logo, un sello, un adorno. Todavía no se sube. */
export async function abrirImagen(archivo: File) {
  if (archivo.size > MAX_FOTO) throw new Error('La imagen pasa de 50 MB.');
  const l = await abrirEnLienzo(archivo, 1600);
  return { url: urlLocal(await conAlfa(l)), ancho: l.width, alto: l.height };
}

/** El del menú, liviano, y el grande para los diseños. */
const LOGO_ALTO = 240, LOGO_ANCHO = 900, LOGO_GRANDE = 1600;

/** Prepara un logo o una de sus versiones: le quita el fondo liso y los márgenes. En el menú sale en blanco, y con fondo sería un cuadro. */
export async function subirLogo(archivo: File, avance: Avance): Promise<Foto> {
  if (archivo.size > MAX_FOTO) throw new Error('El logo pasa de 50 MB.');
  const l = await abrirEnLienzo(archivo, LOGO_GRANDE);
  const W = l.width, H = l.height, g = l.getContext('2d', { willReadFrequently: true })!, datos = g.getImageData(0, 0, W, H), d = datos.data;
  let claros = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 128) claros++;
  if (claros < W * H * 0.02) {
    const esquinas = [0, W - 1, (H - 1) * W, H * W - 1].map((p) => [d[p * 4], d[p * 4 + 1], d[p * 4 + 2]]);
    const fondo = esquinas[0], lejos = (p: number) => Math.hypot(d[p * 4] - fondo[0], d[p * 4 + 1] - fondo[1], d[p * 4 + 2] - fondo[2]);
    if (esquinas.some((e) => Math.hypot(e[0] - fondo[0], e[1] - fondo[1], e[2] - fondo[2]) > 30)) throw new Error('Ese logo tiene una foto o varios colores detrás. Súbelo con el fondo transparente, en PNG.');
    // desde los bordes hacia dentro, hasta tocar el dibujo. El filo queda suave
    const visto = new Uint8Array(W * H), cola: number[] = [];
    const entra = (p: number) => { if (!visto[p] && lejos(p) < 70) { visto[p] = 1; cola.push(p); } };
    // si el fondo es claro se vacían también los huecos, como el de una O: en el menú se verían rellenos
    if (Math.min(...fondo) > 200) for (let p = 0; p < W * H; p++) entra(p);
    for (let x = 0; x < W; x++) { entra(x); entra((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { entra(y * W); entra(y * W + W - 1); }
    while (cola.length) {
      const p = cola.pop()!, x = p % W;
      if (x) entra(p - 1); if (x < W - 1) entra(p + 1); if (p >= W) entra(p - W); if (p < (H - 1) * W) entra(p + W);
    }
    for (let p = 0; p < W * H; p++) if (visto[p]) d[p * 4 + 3] = Math.max(0, Math.min(255, ((lejos(p) - 20) / 50) * 255));
    g.putImageData(datos, 0, 0);
  }
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let p = 0; p < W * H; p++) if (d[p * 4 + 3] > 24) { const x = p % W, y = (p - x) / W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) throw new Error('Ese archivo se ve vacío. Prueba con otro.');
  const ancho = x1 - x0 + 1, alto = y1 - y0 + 1;
  if (Math.max(ancho, alto) < 100) throw new Error('El logo es muy pequeño y se vería borroso. Busca uno más grande.');
  const k = Math.min(1, LOGO_ALTO / alto, LOGO_ANCHO / ancho), copias = (k < 0.8 ? [k, 1] : [k]).map((e) => {
    const sale = document.createElement('canvas');
    sale.width = Math.max(1, Math.round(ancho * e)); sale.height = Math.max(1, Math.round(alto * e));
    const s = sale.getContext('2d')!;
    s.imageSmoothingQuality = 'high';
    s.drawImage(l, x0, y0, ancho, alto, 0, 0, sale.width, sale.height);
    return sale;
  });
  const rutas = await subirTodos(await Promise.all(copias.map(conAlfa)), avance);
  return { src: rutas[0], alt: '', ancho: copias[0].width, alto: copias[0].height, ...(copias.length > 1 && { srcSet: copias.map((c, i) => `${rutas[i]} ${c.width}w`).join(', ') }) };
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
export async function abrirVideo(archivo: File, conSonido?: boolean): Promise<VideoAbierto | null> {
  if (archivo.size > MAX_ORIGINAL) throw new Error('El video pasa de 1 GB. Recórtalo un poco en el celular antes de subirlo.');
  const v = document.createElement('video'), url = URL.createObjectURL(archivo);
  let sirve = false;
  try {
    await cargado(v, url, 'loadedmetadata');
    if (!v.videoWidth || !Number.isFinite(v.duration)) throw new Error(NO_SE_VE);
    if (await (await import('./video')).sePuedeConvertir(archivo, conSonido)) {
      sirve = true;
      return { archivo, url, ancho: v.videoWidth, alto: v.videoHeight, duracion: v.duration };
    }
    if (conSonido) throw new Error('Este navegador no puede preparar videos con sonido. Usa Chrome o Edge en una computadora, o Safari al día.');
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

async function convertir(archivo: File, tramo: Tramo, avance: Avance, reel?: boolean) {
  try {
    return await (await import('./video')).convertir(archivo, tramo, avance, reel);
  } catch (e) {
    console.warn(e);
    throw new Error('No se pudo preparar el video. Prueba con otro tramo o desde otro equipo.');
  }
}
/** Recorta, comprime y sube. El avance reparte la primera mitad para preparar y la segunda para subir. */
export const subirTramo = async (archivo: File, tramo: Tramo, avance: Avance) => enviarVideo(await convertir(archivo, tramo, (p) => avance(p / 2)), (p) => avance(0.5 + p / 2));
/** El video para Instagram, con sonido. Todavía no se sube. */
export async function prepararReel(archivo: File, tramo: Tramo, avance: Avance) {
  return conPoster(await convertir(archivo, tramo, avance, true));
}
async function conPoster(mp4: Blob) {
  const poster = await posterDe(mp4);
  return { video: urlLocal(mp4), poster: urlLocal(poster) };
}

export type AudioAbierto = { archivo: File; url: string; nombre: string; duracion: number };

/** Abre un audio, o un video del que se usa el sonido, para ponérselo a una foto. */
export async function abrirAudio(archivo: File): Promise<AudioAbierto> {
  if (archivo.size > MAX_ORIGINAL) throw new Error('El audio pasa de 1 GB.');
  const { duracionDe, sePuedeUnir } = await import('./unir');
  if (!(await sePuedeUnir())) throw new Error('Este navegador no puede ponerle música a una foto. Usa Chrome o Edge en una computadora, o Safari al día.');
  const duracion = await duracionDe(archivo);
  if (duracion === null) throw new Error('Ese archivo no tiene sonido o no se puede abrir aquí. Prueba con un MP3 o un M4A.');
  if (duracion < 3) throw new Error('El audio tiene que durar al menos 3 segundos.');
  return { archivo, url: URL.createObjectURL(archivo), nombre: archivo.name.replace(/\.[^.]+$/, ''), duracion };
}

/** Une la foto y el fragmento en un video. Todavía no se sube. */
export async function prepararConMusica(foto: HTMLImageElement, archivo: File, fragmento: Fragmento, avance: Avance) {
  let mp4: Blob;
  try {
    mp4 = await (await import('./unir')).unir(foto, archivo, fragmento, avance);
  } catch (e) {
    console.warn(e);
    throw new Error('No se pudo poner la música. Prueba con otro audio o desde otro equipo.');
  }
  return conPoster(mp4);
}

/** Para navegadores que no comprimen: sube como está un video que ya es liviano, sin su ubicación. */
export async function subirVideo(archivo: File, avance: Avance): Promise<Video> {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  if (revisarVideo(bytes).soloApple) throw new Error('Este video está en un formato que muchos celulares no pueden ver (HEVC). En el iPhone: Ajustes, Cámara, Formatos, "El más compatible", y grábalo de nuevo.');
  return enviarVideo(new Blob([bytes], { type: archivo.type }), avance);
}

async function posterDe(blob: Blob) {
  const v = document.createElement('video'), url = URL.createObjectURL(blob);
  try {
    await cargado(v, url, 'seeked', () => { v.currentTime = Math.min(0.5, v.duration / 2 || 0); });
    const corte = { x: 0, y: 0, ancho: v.videoWidth, alto: v.videoHeight };
    return (await lienzo(v, corte, Math.min(800, v.videoWidth))).blob;
  } finally {
    v.onerror = null;
    v.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

async function enviarVideo(blob: Blob, avance: Avance): Promise<Video> {
  const [video, poster] = await subirTodos([blob, await posterDe(blob)], avance);
  return { video, poster, alt: '' };
}
