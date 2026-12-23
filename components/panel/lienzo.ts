import type { Diseno, Estilo } from '@/contenido/diseno';

/* De lo que se ve en el estudio al JPG que recibe Instagram. Se mide cada letra donde la puso el navegador y se dibuja
   en el mismo sitio, así la imagen sale igual que en pantalla sin volver a calcular los renglones. */

export const ANCHO = 1080;
export const altoDe = (historia: boolean) => (historia ? 1920 : 1350);

/** Franja de color que se funde con la foto: de abajo hacia arriba, opacidad y altura (0 a 1). */
export type Velo = { arriba: number; alto: number; pasos: [number, number][] };
export function veloDe(estilo: Estilo, claro: boolean, historia: boolean): Velo | null {
  if (estilo === 'grande') return claro ? { arriba: 0.22, alto: 0.78, pasos: [[0.94, 0], [0.84, 0.5], [0, 1]] } : { arriba: 0.3, alto: 0.7, pasos: [[0.94, 0], [0.62, 0.5], [0, 1]] };
  if (estilo === 'bloque') return { arriba: 0.36, alto: 0.2405, pasos: [[1, 0], [0, 1]] };
  if (estilo === 'verso') return historia ? { arriba: 0.24, alto: 0.4205, pasos: [[1, 0.04], [0, 1]] } : { arriba: 0.22, alto: 0.4405, pasos: [[1, 0.04], [0, 1]] };
  return null;
}
const rgba = (hex: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
export const pintura = (v: Velo, color: string) => `linear-gradient(0deg,${v.pasos.map(([a, p]) => `${rgba(color, a)} ${p * 100}%`).join(',')})`;

/** El acercamiento con el que la foto se ve completa. 1: ya tiene la forma del marco. */
export const completa = (foto: { ancho: number; alto: number }, razon: number) => Math.min(foto.ancho / foto.alto / razon, (razon * foto.alto) / foto.ancho);

/** Dónde queda la foto dentro de su marco. Solo sin diseño puede no llenarlo. Todo en partes del marco. */
export function encuadre(d: Pick<Diseno, 'x' | 'y' | 'zoom' | 'estilo'>, foto: { ancho: number; alto: number }, marco: { ancho: number; alto: number }) {
  const k = Math.max(marco.ancho / foto.ancho, marco.alto / foto.alto) * (d.estilo === 'foto' ? d.zoom : Math.max(1, d.zoom)), ancho = (foto.ancho * k) / marco.ancho, alto = (foto.alto * k) / marco.alto;
  return { ancho, alto, x: (1 - ancho) * (ancho < 1 ? 0.5 : d.x), y: (1 - alto) * (alto < 1 ? 0.5 : d.y) };
}

export async function dibujar(hoja: HTMLElement, d: Diseno, velo: Velo | null, foto: HTMLImageElement | null, historia: boolean): Promise<Blob> {
  const l = document.createElement('canvas'), g = l.getContext('2d')!;
  l.width = ANCHO; l.height = altoDe(historia);
  const base = hoja.getBoundingClientRect(), k = ANCHO / base.width;
  const caja = (e: Element) => { const r = e.getBoundingClientRect(); return { x: (r.left - base.left) * k, y: (r.top - base.top) * k, w: r.width * k, h: r.height * k }; };
  g.imageSmoothingQuality = 'high';
  g.fillStyle = d.color;
  g.fillRect(0, 0, l.width, l.height);

  const marco = hoja.querySelector('.pz-foto');
  if (marco && foto) {
    const m = caja(marco), e = encuadre(d, { ancho: foto.naturalWidth, alto: foto.naturalHeight }, { ancho: m.w, alto: m.h });
    g.save();
    g.beginPath(); g.rect(m.x, m.y, m.w, m.h); g.clip();
    g.drawImage(foto, m.x + e.x * m.w, m.y + e.y * m.h, e.ancho * m.w, e.alto * m.h);
    g.restore();
  }
  if (velo) {
    const y = velo.arriba * l.height, h = velo.alto * l.height, gr = g.createLinearGradient(0, y + h, 0, y);
    for (const [a, p] of velo.pasos) gr.addColorStop(p, rgba(d.color, a));
    g.fillStyle = gr;
    g.fillRect(0, y, l.width, h);
  }
  const logo = hoja.querySelector<HTMLImageElement>('img.pz-logo');
  if (logo) { await logo.decode().catch(() => {}); const c = caja(logo); if (logo.naturalWidth) g.drawImage(logo, c.x, c.y, c.w, c.h); }
  for (const e of hoja.querySelectorAll('[data-letras]')) letras(g, e, base, k);

  for (const calidad of [0.94, 0.88, 0.8]) {
    const blob = await new Promise<Blob | null>((r) => l.toBlob(r, 'image/jpeg', calidad));
    if (blob && blob.size < 4 * 1024 * 1024) return blob;
  }
  throw new Error('No se pudo crear la imagen. Prueba desde otro equipo.');
}

function letras(g: CanvasRenderingContext2D, e: Element, base: DOMRect, k: number) {
  const s = getComputedStyle(e), pasos = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), rango = document.createRange();
  g.font = `${s.fontStyle} ${s.fontWeight} ${parseFloat(s.fontSize) * k}px ${s.fontFamily}`;
  g.fillStyle = s.color; g.textBaseline = 'alphabetic';
  const m = g.measureText('Ag'), linea = m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
  const partir = 'Segmenter' in Intl ? (t: string) => [...new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(t)].map((x) => x.segment) : (t: string) => Array.from(t);
  for (let n = pasos.nextNode(); n; n = pasos.nextNode()) {
    let i = 0;
    for (const letra of partir(n.nodeValue ?? '')) {
      rango.setStart(n, i); i += letra.length; rango.setEnd(n, i);
      if (!letra.trim()) continue;
      const r = [...rango.getClientRects()].find((c) => c.width > 0);
      if (r) g.fillText(letra, (r.left - base.left) * k, (r.top - base.top + r.height * linea) * k);
    }
  }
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

/** Dónde va la foto en cada estilo, en partes de la hoja. */
export function marcoDe(estilo: Estilo, historia: boolean) {
  switch (estilo) {
    case 'letras': return null;
    case 'foto': case 'grande': return { x: 0, y: 0, ancho: 1, alto: 1 };
    case 'bloque': return { x: 0, y: 0, ancho: 1, alto: 0.6 };
    case 'verso': return { x: 0, y: 0, ancho: 1, alto: 0.66 };
    case 'fecha': return { x: 0.34, y: 0, ancho: 0.66, alto: historia ? 0.58 : 0.64 };
    case 'marco': return historia ? { x: 0.05, y: 0.1406, ancho: 0.9, alto: 0.56 } : { x: 0.05, y: 0.04, ancho: 0.9, alto: 0.74 };
  }
}

/** Cuánto de la hoja puede ocupar el texto. En los demás estilos ya tiene su caja. */
const TOPE: Partial<Record<Estilo, [post: number, historia: number]>> = { grande: [0.53, 0.5], verso: [0.42, 0.36], fecha: [0.3, 0.25], marco: [0.165, 0.15] };

/** Achica el título hasta que quepa sin partir palabras. false: ni en su tamaño más pequeño cabe. */
export function ajustar(hoja: HTMLElement, estilo: Estilo, historia: boolean) {
  if (estilo === 'foto') return true;
  const caja = hoja.querySelector<HTMLElement>('.pz-caja')!, ti = hoja.querySelector<HTMLElement>('.pz-ti')!, tope = TOPE[estilo];
  // "k" achica el título; el detalle solo si con eso no alcanza
  for (let k = 1; k > 0.24; k -= 0.03) {
    hoja.style.setProperty('--k', k.toFixed(2));
    hoja.style.setProperty('--kd', k < 0.4 ? '.8' : '1');
    const alto = tope ? caja.offsetHeight : ti.offsetHeight + parseFloat(getComputedStyle(ti).marginTop) + (caja.lastElementChild as HTMLElement).offsetHeight + hoja.clientWidth * 0.02;
    if (alto <= (tope ? hoja.clientHeight * tope[historia ? 1 : 0] : caja.clientHeight) + 1 && ti.scrollWidth <= ti.clientWidth + 1) return true;
  }
  return false;
}
