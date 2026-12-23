import type { Contenido, TextoPortada } from './tipos';

export const MAX_TITULO = 40, MAX_SUBTITULO = 160;
const INICIAL: TextoPortada = {
  titulo: 'Nadie está demasiado lejos',
  destaca: 'demasiado lejos',
  subtitulo: '¿Te sientes perdido, cansado o lejos de Dios? Ven como estás. En Oasis de Bendición II hay una familia que te espera.',
};

/** Lo que escribió el equipo, o el texto de siempre. */
export const portadaDe = (c: Contenido) => c.portada ?? INICIAL;

/** Ancho aproximado de cada letra en la negrita de los títulos. */
const ancho = (t: string) => [...t].reduce((s, l) => s + (/[ijl.,:;'!¡|]/.test(l) ? 0.3 : /[frtI\s()"“”-]/.test(l) ? 0.38 : /[mwMW—]/.test(l) ? 0.9 : l !== l.toLowerCase() ? 0.72 : 0.58), 0);
/** Lo que cabe en un renglón con la letra a su tamaño completo. */
const CABE = ancho('Nadie está');

/** Cuánto achicar la letra de un título de un solo renglón para que ocupe lo mismo que el de siempre. */
export const escalaPara = (texto: string, original: string) => +Math.min(1, ancho(original) / ancho(texto.trim())).toFixed(3);

/** Reparte en renglones de "tope" de ancho, sin partir palabras. */
const repartirEn = (palabras: string[], tope: number) => palabras.reduce<string[]>((l, p) => {
  const junto = l.length ? `${l.at(-1)} ${p}` : p;
  return l.length && ancho(junto) <= tope ? [...l.slice(0, -1), junto] : [...l, p];
}, []);
/** Cuántas letras de ancho necesita un título para que ninguna palabra se parta y quepa en tres renglones. Con eso el CSS achica la letra solo si hace falta (--em en site.css). */
export function anchoDeTitulo(texto: string) {
  const palabras = texto.trim().split(/\s+/).filter(Boolean);
  let tope = Math.max(1, ...palabras.map(ancho));
  while (repartirEn(palabras, tope).length > 3) tope += 0.25;
  return +tope.toFixed(2);
}

/** Reparte el título en tres renglones como máximo y dice cuánto achicar la letra para que quepa. "oro" es la parte destacada. */
export function renglones({ titulo, destaca }: TextoPortada) {
  const texto = titulo.trim().replace(/\s+/g, ' '), palabras = texto.split(' ');
  const repartir = (tope: number) => repartirEn(palabras, tope);
  let tope = CABE, lineas = repartir(tope);
  while (lineas.length > 3) lineas = repartir((tope += 0.25));
  const escala = Math.min(1, CABE / Math.max(...lineas.map(ancho)));

  const parte = destaca?.trim().replace(/\s+/g, ' '), desde = parte ? texto.indexOf(parte) : -1, hasta = desde < 0 ? -1 : desde + parte!.length;
  let lugar = 0;
  return {
    escala: +escala.toFixed(3),
    lineas: lineas.map((l) => {
      const a = Math.min(l.length, Math.max(0, desde - lugar)), b = Math.min(l.length, Math.max(a, hasta - lugar));
      lugar += l.length + 1;
      return { antes: l.slice(0, a), oro: l.slice(a, b), despues: l.slice(b) };
    }),
  };
}
