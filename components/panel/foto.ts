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
