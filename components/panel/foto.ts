/** El acercamiento con el que la foto se ve completa. 1: ya tiene la forma del marco. */
export const completa = (foto: { ancho: number; alto: number }, razon: number) => Math.min(foto.ancho / foto.alto / razon, (razon * foto.alto) / foto.ancho);

/** Dónde queda la foto dentro de su marco, en partes del marco. Si no lo llena, va centrada. */
export function encuadre(d: { x: number; y: number; zoom: number }, foto: { ancho: number; alto: number }, marco: { ancho: number; alto: number }) {
  const k = Math.max(marco.ancho / foto.ancho, marco.alto / foto.alto) * d.zoom, ancho = (foto.ancho * k) / marco.ancho, alto = (foto.alto * k) / marco.alto;
  return { ancho, alto, x: (1 - ancho) * (ancho < 1 ? 0.5 : d.x), y: (1 - alto) * (alto < 1 ? 0.5 : d.y) };
}

export function cargarFoto(src: string) {
  return new Promise<HTMLImageElement>((bien, mal) => {
    const i = new Image();
    // sin esto el navegador no deja guardar una imagen que use fotos del almacén
    i.crossOrigin = 'anonymous';
    i.onload = () => bien(i);
    i.onerror = () => mal(new Error('No se pudo abrir esa foto. Elige otra.'));
    // el almacén puede haber quedado guardado sin permiso de uso: se pide aparte
    i.src = src.startsWith('http') ? `${src}?estudio` : src;
  });
}

const lienzoDe = (ancho: number, alto: number) => { const l = document.createElement('canvas'); l.width = Math.max(1, Math.round(ancho)); l.height = Math.max(1, Math.round(alto)); return l; };

/** Brillo y contraste de -1 a 1. Punto por punto: Safari no sabe ponerle filtros a un lienzo. */
export function retocar(img: HTMLImageElement, brillo: number, contraste: number, gris: boolean) {
  const l = lienzoDe(img.naturalWidth, img.naturalHeight), g = l.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const datos = g.getImageData(0, 0, l.width, l.height), d = datos.data, k = contraste >= 0 ? 1 + contraste * 1.2 : 1 + contraste * 0.8;
  const tabla = Uint8ClampedArray.from({ length: 256 }, (_, v) => (v - 128) * k + 128 + brillo * 110);
  for (let i = 0; i < d.length; i += 4) {
    if (gris) { const v = tabla[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]; d[i] = d[i + 1] = d[i + 2] = v; }
    else { d[i] = tabla[d[i]]; d[i + 1] = tabla[d[i + 1]]; d[i + 2] = tabla[d[i + 2]]; }
  }
  g.putImageData(datos, 0, 0);
  return l;
}

/** Desenfoca achicando y volviendo a agrandar por pasos. "cuanto" va de 0 a 1. */
export function desenfocar(img: HTMLImageElement, cuanto: number) {
  const razon = img.naturalHeight / img.naturalWidth, menor = Math.round(260 * Math.pow(12 / 260, cuanto));
  let previo: CanvasImageSource = img;
  const pasos: number[] = [];
  for (let n = 640; n > menor * 1.6; n /= 2) pasos.push(n);
  for (let n = menor; n < 1080; n *= 2) pasos.push(n);
  for (const n of [...pasos, 1080]) {
    const l = lienzoDe(n, n * razon), g = l.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(previo, 0, 0, l.width, l.height);
    previo = l;
  }
  return previo as HTMLCanvasElement;
}

/** El logo en un solo color. */
export function deUnColor(img: HTMLImageElement, color: string) {
  const l = lienzoDe(img.naturalWidth, img.naturalHeight), g = l.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, l.width, l.height);
  return l;
}
