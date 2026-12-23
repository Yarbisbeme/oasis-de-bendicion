import { contraste } from './colores';
import { COLORES, tonos, type Diseno, type Traido } from './diseno';
import type { Logos } from './logo';

/* Los diseños de Instagram y sus plantillas. Cada uno es una hoja de 1080 de ancho con capas (foto, texto, franjas, logo).
   Las medidas están en píxeles de la publicación de Instagram (1080 × 1350) y cada capa dice cómo se acomoda en
   los demás tamaños: pegada arriba, pegada abajo o estirada con la hoja. Así una misma plantilla sirve para la
   publicación, la historia, el cuadrado y la hoja para imprimir sin dibujarla cuatro veces. */

export const ANCHO = 1080, ALTO_BASE = 1350;

export const FORMATOS = [
  { id: 'post', nombre: 'Publicación', alto: 1350, salida: [1080, 1350], instagram: true },
  { id: 'historia', nombre: 'Historia o estado', alto: 1920, salida: [1080, 1920], instagram: true },
  { id: 'cuadro', nombre: 'Cuadrado', alto: 1080, salida: [1080, 1080], instagram: false },
  // carta: 8.5 × 11 pulgadas a 300 puntos por pulgada
  { id: 'hoja', nombre: 'Hoja carta para imprimir', alto: 1398, salida: [2550, 3300], instagram: false },
] as const;
export type Formato = (typeof FORMATOS)[number]['id'];
export const formatoDe = (id: Formato) => FORMATOS.find((f) => f.id === id)!;

/** Las dos de la iglesia van primero. "variable" es la del CSS (app/(panel)/panel/letras.ts); los pesos, los que tiene cada una. */
export const LETRAS = [
  { id: 'titulo', nombre: 'Geist', variable: '--letra-titulo', pesos: [400, 500, 600, 700, 800] },
  { id: 'serif', nombre: 'Garamond', variable: '--letra-versiculo', pesos: [400, 500, 600, 700, 800] },
  { id: 'montserrat', nombre: 'Montserrat', variable: '--letra-montserrat', pesos: [400, 500, 600, 700, 800] },
  { id: 'oswald', nombre: 'Oswald', variable: '--letra-oswald', pesos: [400, 500, 600, 700] },
  { id: 'anton', nombre: 'Anton', variable: '--letra-anton', pesos: [400] },
  { id: 'playfair', nombre: 'Playfair', variable: '--letra-playfair', pesos: [400, 500, 600, 700, 800] },
  { id: 'caveat', nombre: 'Caveat', variable: '--letra-caveat', pesos: [400, 500, 600, 700] },
  { id: 'dancing', nombre: 'Dancing', variable: '--letra-dancing', pesos: [400, 500, 600, 700] },
] as const;
export type Letra = (typeof LETRAS)[number]['id'];
export const PESOS = [400, 500, 600, 700, 800] as const;
export type Peso = (typeof PESOS)[number];
/** El más parecido de los que tiene esa letra. */
export const pesoDe = (letra: Letra, peso: number) => ([...LETRAS.find((l) => l.id === letra)!.pesos] as Peso[]).reduce((a, b) => (Math.abs(b - peso) < Math.abs(a - peso) ? b : a));
export type Borde = { ancho: number; color: Tinta };

/** arriba y abajo: se quedan a la misma distancia de ese borde. escala: posición y alto crecen con la hoja. sigue: solo la posición. */
export type Ancla = 'arriba' | 'abajo' | 'escala' | 'sigue';
/** De qué color se pinta: los dos primeros se eligen solos según el fondo para que siempre se lea. */
export type Tinta = 'texto' | 'acento' | 'fondo' | `#${string}`;
/** Lo que se llena con los datos de la web. */
export type Campo = 'titulo' | 'detalle' | 'numero' | 'dia';

/** Dónde va en un tamaño concreto, cuando acomodarla sola no basta (en el cuadrado no cabe lo mismo que en la historia). */
export type Ajuste = { x?: number; y?: number; w?: number; h?: number; tam?: number };
type Caja = { id: string; x: number; y: number; w: number; h: number; ancla: Ancla; giro?: number; /** No se toca en la hoja: solo se elige desde la lista. */ fija?: boolean; por?: Partial<Record<Formato, Ajuste>> };
export type CapaTexto = Caja & {
  tipo: 'texto'; campo?: Campo; texto: string; tam: number; letra: Letra; peso: Peso; cursiva?: boolean; mayus?: boolean; opacidad?: number;
  /** De 0 a 1. */ sombra?: number; contorno?: Borde; /** Un fondo detrás de las letras. */ caja?: { color: Tinta; opacidad: number; radio: number };
  /** Alto del renglón y espacio entre letras (en partes del tamaño). */
  linea: number; espacio: number; color: Tinta; alinear: 'left' | 'center' | 'right'; vertical: 'top' | 'middle' | 'bottom';
  /** Se achica hasta caber en su caja. */
  ajustar?: boolean;
  /** Se escribió a mano: al cambiar de actividad no se reemplaza. */
  mano?: boolean;
};
/** fx y fy: dónde queda la foto en su marco (0 a 1). Con zoom 1 lo llena; con menos se ve lo que hay detrás. */
export type CapaFoto = Caja & { tipo: 'foto'; src: string | null; fx: number; fy: number; zoom: number;
  /** 0: esquinas rectas; 1: redondas del todo. */ radio?: number; borde?: Borde; opacidad?: number;
  /** De -1 a 1. */ brillo?: number; contraste?: number; gris?: boolean;
  /** Cuánto del color del fondo va encima, de 0 a 1. */ tinte?: number; /** De 0 a 1. */ desenfoque?: number;
  /** Un logo, un sello o un adorno: no se cambia al elegir otra foto ni otra plantilla. */ imagen?: boolean;
};
/** Franja del color del fondo que se funde con la foto. pasos: [opacidad, dónde], de abajo hacia arriba. */
export type CapaVelo = Caja & { tipo: 'velo'; pasos: [number, number][]; /** 1: como viene; 0: no se ve. */ fuerza?: number };
export type CapaForma = Caja & { tipo: 'forma'; color: Tinta; circulo?: boolean; radio?: number; opacidad?: number; borde?: Borde };
export type TintaLogo = 'color' | 'blanco' | 'negro' | 'letras';
/** Siempre es el logo de la web. cual: uno de los incluidos o de las versiones de Menú y pie (logo.ts). Sin color elegido se decide según el fondo. */
export type CapaLogo = Caja & { tipo: 'logo'; cual?: string; version?: TintaLogo; opacidad?: number };
export type Capa = CapaTexto | CapaFoto | CapaVelo | CapaForma | CapaLogo;

/** Un diseño: lo que se edita y lo que se guarda con la publicación para poder volver a abrirlo. */
export type Hoja = { fondo: string; relleno?: Relleno; capas: Capa[] };
/** "fondo" sigue siendo el color que manda en los textos y las franjas. */
export type Relleno = { tipo: 'degradado'; hasta: string; angulo: number };
export type Plantilla = Hoja & { nombre: string };
export type Guardada = { id: number; nombre: string; plantilla: Plantilla; autor: string | null; mia: boolean };

export const MAX_FOTOS_HOJA = 8, MAX_CAPAS = 26, MAX_TEXTO_CAPA = 300, MAX_NOMBRE = 40;

/* ---------- cómo se acomoda en cada tamaño ---------- */

/** En la historia, Instagram tapa arriba y abajo: el texto se aleja de esos bordes. */
const MARGEN_HISTORIA = { arriba: 194, abajo: -216 };

export function colocar(c: Caja, f: Formato) {
  const alto = formatoDe(f).alto, k = alto / ALTO_BASE, extra = f === 'historia' ? MARGEN_HISTORIA : { arriba: 0, abajo: 0 };
  const base = { arriba: { y: c.y + extra.arriba, h: c.h }, abajo: { y: c.y + alto - ALTO_BASE + extra.abajo, h: c.h }, escala: { y: c.y * k, h: c.h * k }, sigue: { y: c.y * k, h: c.h } }[c.ancla];
  return { x: c.x, w: c.w, ...base, ...c.por?.[f] };
}
/** Lo contrario: de donde quedó en este tamaño a lo que se guarda. Si ese tamaño tiene su propio lugar, se cambia solo ese. */
export function devolver(c: Caja, x: number, y: number, w: number, h: number, f: Formato): Partial<Caja> {
  const propio = c.por?.[f];
  if (propio) return { por: { ...c.por, [f]: { ...propio, x, y, w, h } } };
  const alto = formatoDe(f).alto, k = alto / ALTO_BASE, extra = f === 'historia' ? MARGEN_HISTORIA : { arriba: 0, abajo: 0 };
  const yh = { arriba: { y: y - extra.arriba, h }, abajo: { y: y - alto + ALTO_BASE - extra.abajo, h }, escala: { y: y / k, h: h / k }, sigue: { y: y / k, h } }[c.ancla];
  return { x, w, ...yh };
}
/** El tamaño de la letra en este formato. */
export const tamDe = (c: CapaTexto, f: Formato) => c.por?.[f]?.tam ?? c.tam;

export function pintura(t: Tinta, fondo: string) {
  if (t === 'fondo') return fondo;
  if (t === 'texto' || t === 'acento') return tonos(fondo)[t];
  return t;
}
/** El color con que se decide si las letras van claras u oscuras. En un degradado, el del medio. */
export const colorDeLetras = ({ fondo, relleno }: Hoja) =>
  relleno?.tipo === 'degradado' ? `#${[1, 3, 5].map((i) => Math.round((parseInt(fondo.slice(i, i + 2), 16) + parseInt(relleno.hasta.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}` : fondo;
/** Para empezar un degradado: un color de la iglesia igual de claro o de oscuro, así las letras se leen en toda la hoja. */
export const parejaDe = (fondo: string) => COLORES.find((c) => c.hex !== fondo && tonos(c.hex).claro === tonos(fondo).claro)!.hex;
/** Qué logo va: el elegido o, si nadie eligió, el que se lee sobre ese fondo. A color solo sobre uno muy claro. */
export function logoPara({ cual, version }: Pick<CapaLogo, 'cual' | 'version'>, fondo: string, { principal, calado, versiones }: Logos): { src: string; tinta: TintaLogo } {
  const { claro } = tonos(fondo), suya = versiones.find((v) => v.id === cual), oscura = versiones.find((v) => v.oscuro);
  const logo = suya ?? { src: principal, calado }, en = (tinta: TintaLogo) => ({ src: (tinta === 'blanco' || tinta === 'negro') && logo.calado ? logo.calado : logo.src, tinta });
  if (version) return en(version);
  // las que sube el equipo ya vienen en su color
  if ((suya && !suya.calado) || contraste(fondo, '#ffffff') < 1.35) return en('color');
  return !suya && !claro && oscura ? { src: oscura.src, tinta: 'color' } : en(claro ? 'negro' : 'blanco');
}

/* ---------- las de la iglesia ---------- */

const BLANCO = COLORES.find((c) => c.nombre === 'Blanco')!.hex;
const NEGRO = '#121316', AZUL_NOCHE = '#1b2f86', AZUL_MAR = '#0a6f99', ORO = '#d9a936', VINO = '#7a1f35';

const texto = (id: string, campo: Campo | undefined, valor: string, caja: Omit<Caja, 'id'>, estilo: Partial<CapaTexto>): CapaTexto => ({
  id, tipo: 'texto', ...(campo && { campo }), texto: valor, ...caja,
  tam: 48, letra: 'titulo', peso: 500, linea: 1.2, espacio: -0.015, color: 'texto', alinear: 'left', vertical: 'bottom', ...estilo,
});
const titulo = (caja: Omit<Caja, 'id'>, tam: number, estilo: Partial<CapaTexto> = {}) =>
  texto('titulo', 'titulo', 'Campamento de jóvenes', caja, { tam, peso: 800, linea: 0.88, espacio: -0.055, ajustar: true, ...estilo });
const detalle = (caja: Omit<Caja, 'id'>, estilo: Partial<CapaTexto> = {}) => texto('detalle', 'detalle', '14 al 16 de febrero', caja, { ajustar: true, ...estilo });
const marca: CapaLogo = { id: 'logo', tipo: 'logo', x: 764, y: 1124, w: 240, h: 150, ancla: 'abajo' };
const foto = (caja: Omit<Caja, 'id'>): CapaFoto => ({ id: 'foto', tipo: 'foto', src: null, fx: 0.5, fy: 0.25, zoom: 1, ...caja });
const velo = (caja: Omit<Caja, 'id'>, pasos: [number, number][]): CapaVelo => ({ id: 'velo', tipo: 'velo', pasos, ...caja });

/** La foto tal como está. */
export const SOLA: Plantilla & { id: string } = { id: 'sola', nombre: 'Sin diseño', fondo: NEGRO, capas: [foto({ x: 0, y: 0, w: 1080, h: 1350, ancla: 'escala' })] };


export const DE_LA_IGLESIA: (Plantilla & { id: string })[] = [
  {
    id: 'grande', nombre: 'Título grande', fondo: NEGRO,
    capas: [
      foto({ x: 0, y: 0, w: 1080, h: 1350, ancla: 'escala' }),
      velo({ x: 0, y: 405, w: 1080, h: 945, ancla: 'escala' }, [[0.94, 0], [0.62, 0.5], [0, 1]]),
      titulo({ x: 76, y: 520, w: 928, h: 590, ancla: 'abajo' }, 205),
      detalle({ x: 76, y: 1124, w: 620, h: 150, ancla: 'abajo' }),
      marca,
    ],
  },
  {
    id: 'fecha', nombre: 'Fecha', fondo: AZUL_MAR,
    capas: [
      foto({ x: 367, y: 0, w: 713, h: 864, ancla: 'escala', por: { cuadro: { h: 560 } } }),
      texto('numero', 'numero', '14', { x: 43, y: 76, w: 980, h: 476, ancla: 'arriba', por: { cuadro: { y: 54, h: 380, tam: 500 } } }, { tam: 626, peso: 800, linea: 0.76, espacio: -0.08, color: 'acento', vertical: 'top' }),
      texto('dia', 'dia', 'al 16\nde febrero', { x: 76, y: 616, w: 280, h: 110, ancla: 'arriba', por: { cuadro: { y: 446 } } }, { tam: 45, peso: 600, linea: 1.08, espacio: -0.025, vertical: 'top' }),
      titulo({ x: 76, y: 880, w: 928, h: 230, ancla: 'abajo' }, 151, { linea: 0.9 }),
      detalle({ x: 76, y: 1124, w: 620, h: 150, ancla: 'abajo' }),
      marca,
    ],
  },
  {
    id: 'verso', nombre: 'Versículo', fondo: AZUL_NOCHE,
    capas: [
      foto({ x: 0, y: 0, w: 1080, h: 891, ancla: 'escala' }),
      velo({ x: 0, y: 297, w: 1080, h: 595, ancla: 'escala' }, [[1, 0.04], [0, 1]]),
      texto('titulo', 'titulo', 'Todo lo puedo en Cristo que me fortalece.', { x: 76, y: 640, w: 928, h: 500, ancla: 'abajo' }, { tam: 114, letra: 'serif', peso: 400, cursiva: true, linea: 1.04, espacio: -0.02, ajustar: true }),
      detalle({ x: 76, y: 1186, w: 620, h: 88, ancla: 'abajo' }, { tam: 42, color: 'acento' }),
      marca,
    ],
  },
  {
    id: 'bloque', nombre: 'Bloque', fondo: AZUL_NOCHE,
    capas: [
      foto({ x: 0, y: 0, w: 1080, h: 810, ancla: 'escala' }),
      velo({ x: 0, y: 486, w: 1080, h: 325, ancla: 'escala' }, [[1, 0], [0, 1]]),
      titulo({ x: 76, y: 715, w: 928, h: 400, ancla: 'sigue' }, 227, { vertical: 'top' }),
      detalle({ x: 76, y: 1124, w: 620, h: 150, ancla: 'abajo' }),
      marca,
    ],
  },
  {
    id: 'letras', nombre: 'Solo letras', fondo: ORO,
    capas: [
      titulo({ x: 76, y: 76, w: 928, h: 960, ancla: 'arriba' }, 270, { linea: 0.86, vertical: 'top' }),
      detalle({ x: 76, y: 1124, w: 620, h: 150, ancla: 'abajo' }),
      marca,
    ],
  },
  {
    id: 'marco', nombre: 'Marco', fondo: BLANCO,
    capas: [
      foto({ x: 54, y: 54, w: 972, h: 999, ancla: 'escala', por: { historia: { y: 270, h: 1075 }, cuadro: { h: 720 } } }),
      titulo({ x: 54, y: 1072, w: 972, h: 118, ancla: 'abajo' }, 91, { linea: 0.95, espacio: -0.045, vertical: 'top' }),
      detalle({ x: 54, y: 1200, w: 700, h: 86, ancla: 'abajo' }, { tam: 39 }),
      { id: 'logo', tipo: 'logo', x: 896, y: 1150, w: 130, h: 123, ancla: 'abajo' },
    ],
  },
  {
    id: 'aviso', nombre: 'Aviso', fondo: VINO,
    capas: [
      { id: 'raya', tipo: 'forma', color: 'acento', x: 76, y: 76, w: 928, h: 8, ancla: 'arriba' },
      texto('nota', undefined, 'Te esperamos', { x: 76, y: 112, w: 928, h: 60, ancla: 'arriba' }, { tam: 44, peso: 600, color: 'acento', vertical: 'top' }),
      titulo({ x: 76, y: 196, w: 928, h: 640, ancla: 'arriba' }, 190, { linea: 0.9, vertical: 'top' }),
      detalle({ x: 76, y: 1010, w: 700, h: 264, ancla: 'abajo' }, { tam: 52, linea: 1.25 }),
      marca,
    ],
  },
];

/* ---------- llenar con lo que ya está en la web ---------- */

/** Pone en la plantilla el título, el detalle, la fecha y la foto de algo de la web. Lo escrito a mano se queda. */
export function llenar<H extends Hoja>(p: H, t: Traido | null, hoy: { numero: string; dia: string }): H {
  const valores: Record<Campo, string | undefined> = t
    ? { titulo: t.pone.titulo, detalle: t.pone.detalle, numero: (t.pone.fecha ?? hoy).numero, dia: (t.pone.fecha ?? hoy).dia }
    : { titulo: undefined, detalle: undefined, numero: hoy.numero, dia: hoy.dia };
  return {
    ...p,
    capas: p.capas.map((c) => {
      if (c.tipo === 'texto' && c.campo && !c.mano && valores[c.campo] !== undefined) return { ...c, texto: valores[c.campo]! };
      if (c.tipo === 'foto' && !c.imagen && t?.foto) return { ...c, src: t.foto, fx: 0.5, fy: 0.25, zoom: 1 };
      return c;
    }),
  };
}

/** Pone una foto en todos los marcos que no tienen. */
export const conFoto = <H extends Hoja>(p: H, src: string | null): H => ({ ...p, capas: p.capas.map((c) => (c.tipo === 'foto' && !c.imagen && !c.src ? { ...c, src } : c)) });

/** Cambia de plantilla sin perder lo que ya se puso: los textos y las fotos pasan a la nueva. */
export function aplicar(antes: Hoja, { fondo, relleno, capas }: Hoja, t: Traido | null, hoy: { numero: string; dia: string }, foto: string | null): Hoja {
  const textos = new Map(antes.capas.flatMap((c) => (c.tipo === 'texto' && c.campo ? [[c.campo, c] as const] : []))), fotos = fotosDe(antes);
  let n = 0;
  return conFoto({
    fondo, ...(relleno && { relleno }), capas: llenar({ fondo, capas }, t, hoy).capas.map((c) => {
      if (c.tipo === 'texto' && c.campo) { const x = textos.get(c.campo); return x ? { ...c, texto: x.texto, mano: x.mano } : c; }
      if (c.tipo === 'foto' && !c.imagen) { const x = fotos[n++]; return x ? { ...c, src: x.src, fx: x.fx, fy: x.fy, zoom: Math.max(1, x.zoom), brillo: x.brillo, contraste: x.contraste, gris: x.gris } : c; }
      return c;
    }),
  }, foto);
}

/** Así se guardaban antes los diseños de Instagram: un estilo fijo con su título, su detalle y su foto. */
export function deDiseno(d: Diseno, mano?: boolean): Hoja {
  const { capas } = DE_LA_IGLESIA.find((p) => p.id === d.estilo) ?? SOLA, valores: Record<Campo, string | undefined> = { titulo: d.titulo, detalle: d.detalle, numero: d.fecha?.numero, dia: d.fecha?.dia };
  return {
    fondo: d.color, capas: capas.map((c) => {
      if (c.tipo === 'texto' && c.campo && valores[c.campo] !== undefined) return { ...c, texto: valores[c.campo]!, ...(mano && { mano }) };
      return c.tipo === 'foto' ? { ...c, src: d.foto, fx: d.x, fy: d.y, zoom: d.zoom, ...(d.zoom < 1 && { fx: 0.5, fy: 0.5 }) } : c;
    }),
  };
}

/** Las fotos del diseño, sin logos ni adornos. La borrosa del fondo va al final: la que cuenta es la que se ve. */
export const fotosDe = (h: Hoja) => h.capas.filter((c): c is CapaFoto & { src: string } => c.tipo === 'foto' && !!c.src && !c.imagen).sort((a, b) => +!!a.desenfoque - +!!b.desenfoque);
/** La foto que va detrás de todo. */
export const esFondo = (c: Capa): boolean => c.tipo === 'foto' && c.id.startsWith('fondo');
export const HOJA_ENTERA = { x: 0, y: 0, w: ANCHO, h: ALTO_BASE, ancla: 'escala' as const, por: undefined, giro: undefined };
/** La foto borrosa fue primero un tipo de fondo aparte. Ahora es una foto más, así se mueve y se agranda igual. */
export function alDia<H extends Hoja>(h: Omit<H, 'relleno'> & { relleno?: Relleno | { tipo: 'foto'; src: string | null; desenfoque: number; tinte: number } }): H {
  const r = h.relleno;
  if (r?.tipo !== 'foto') return h as unknown as H;
  const { relleno: _, ...resto } = h, src = r.src ?? fotosDe(h as unknown as Hoja)[0]?.src;
  return { ...resto, capas: [...(src ? [{ id: 'fondo', tipo: 'foto', src, fx: 0.5, fy: 0.5, zoom: 1.06, desenfoque: r.desenfoque, tinte: r.tinte, x: 0, y: 0, w: ANCHO, h: ALTO_BASE, ancla: 'escala' } satisfies CapaFoto] : []), ...h.capas] } as unknown as H;
}
/** Todos los archivos que usa. */
export const fuentesDe = (h: Hoja) => [...new Set(h.capas.flatMap((c) => (c.tipo === 'foto' && c.src ? [c.src] : [])))];
/** El mismo diseño con sus fotos en otra dirección, y sin nada más que el diseño. */
export const conFuentes = ({ fondo, relleno, capas }: Hoja, de: (src: string) => string = (s) => s): Hoja => ({
  fondo, ...(relleno && { relleno }),
  capas: capas.map((c) => (c.tipo === 'foto' && c.src ? { ...c, src: de(c.src) } : c)),
});
/** Lo escrito en la imagen, sin el nombre de la iglesia. */
export const textosDe = (h: Hoja) => h.capas.filter((c): c is CapaTexto => c.tipo === 'texto' && c.id !== 'firma').map((c) => c.texto.replace(/\s+/g, ' ').trim()).filter(Boolean);
export const tituloDe = (h: Hoja) => (h.capas.find((c): c is CapaTexto => c.tipo === 'texto' && c.campo === 'titulo')?.texto ?? textosDe(h)[0] ?? '').replace(/\s+/g, ' ').trim();

/** Lo que Instagram le lee a las personas ciegas: lo escrito en la imagen. */
export function leidoDe(p: Hoja, max: number) {
  const s = textosDe(p).join('. ');
  return s.length <= max ? s : `${s.slice(0, s.lastIndexOf(' ', max - 1))}…`;
}

export const nombreCapa = (c: Capa) =>
  c.tipo === 'foto' ? (c.imagen ? 'Imagen' : esFondo(c) ? 'Foto de fondo' : 'Foto') : c.tipo === 'velo' ? 'Franja de color' : c.tipo === 'forma' ? (c.circulo ? 'Círculo' : c.h <= 14 ? 'Línea' : 'Rectángulo') : c.tipo === 'logo' ? 'Logo'
    : ({ titulo: 'Título', detalle: 'Detalle', numero: 'Número del día', dia: 'Día y mes' } as const)[c.campo!] ?? (c.id === 'firma' ? 'Nombre de la iglesia' : 'Texto');
