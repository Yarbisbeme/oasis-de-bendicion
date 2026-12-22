/* Los colores de los ministerios. Hay diez que combinan con la web; cualquier otro se acerca a ellos. */

const PROPIOS = { jov: '#0a6f99', ado: '#1b2f86', dan: '#b4351b', eva: '#121316', nin: '#d9a936' } as const;
export type Color = keyof typeof PROPIOS | `#${string}`;

export const PALETA: { color: Color; nombre: string }[] = [
  { color: 'jov', nombre: 'Azul mar' },
  { color: 'ado', nombre: 'Azul noche' },
  { color: 'dan', nombre: 'Ladrillo' },
  { color: 'eva', nombre: 'Negro' },
  { color: 'nin', nombre: 'Oro' },
  { color: '#0f665e', nombre: 'Verde agua' },
  { color: '#4d5b2a', nombre: 'Verde olivo' },
  { color: '#7a1f35', nombre: 'Vino' },
  { color: '#4f2d6b', nombre: 'Morado' },
  { color: '#7b4a24', nombre: 'Tierra' },
];

const TINTA = '#141518', BLANCO = '#ffffff';
export const aHex = (c: Color): string => PROPIOS[c as keyof typeof PROPIOS] ?? c;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lineal = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const curva = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const luz = (hex: string) => { const [r, g, b] = rgb(hex).map(lineal); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

/** El color del texto que mejor se lee encima. */
export const tinta = (c: Color) => (contraste(aHex(c), BLANCO) >= 4.5 ? BLANCO : TINTA);
export const seLee = (c: Color) => contraste(aHex(c), tinta(c)) >= 4.5;
/** Para el atributo style: el fondo y su texto. */
export const estiloColor = (c: Color) => ({ '--c': aHex(c), '--ci': tinta(c) });

// OKLCH: claridad, intensidad y tono como los ve el ojo
function aOklch(hex: string) {
  const [r, g, b] = rgb(hex).map(lineal);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, C: Math.hypot(A, B), h: Math.atan2(B, A) };
}
function deOklch(L: number, C: number, h: number) {
  const A = C * Math.cos(h), B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** Conserva el tono elegido, con la claridad y la intensidad de la paleta. Así combina y el texto se lee. */
export function acercar(hex: string): Color {
  const { L, C, h } = aOklch(hex);
  const claro = L > 0.66, l = claro ? Math.min(0.82, Math.max(0.74, L)) : Math.min(0.5, Math.max(0.18, L));
  let c = Math.min(C, claro ? 0.14 : 0.17), v = deOklch(l, c, h);
  while (c > 0.001 && v.some((x) => x < -0.0005 || x > 1.0005)) v = deOklch(l, (c *= 0.95), h);
  return `#${v.map((x) => Math.round(curva(Math.min(1, Math.max(0, x))) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** El primero de la paleta que nadie usa. */
export const colorLibre = (usados: Color[]) => PALETA.find((p) => !usados.some((u) => aHex(u) === aHex(p.color)))?.color ?? PALETA[0].color;

/** Un nombre largo se escribe más pequeño para que quepa entero. */
export const escalaNombre = (nombre: string) => Math.min(1, 11 / nombre.length).toFixed(3);
export const esLargo = (nombre: string) => nombre.length > 8;
