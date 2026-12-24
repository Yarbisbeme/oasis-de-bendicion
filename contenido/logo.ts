import type { Contenido, Foto, LogoExtra } from './tipos';

/** El logo de siempre: se usa mientras nadie suba uno. El equipo lo cambia en Menú y pie. */
export const LOGO: Foto = { src: '/img/logo/oasis-ii-color-m.webp', alt: '', ancho: 320, alto: 253 };
const LOGO_BLANCO: Foto = { ...LOGO, src: '/img/logo/oasis-ii-blanco-m.webp' };
/** El mismo logo para fondos oscuros, con el árbol recortado. Uno subido por el equipo no lo tiene: la web lo pinta de blanco. */
export const blancoDe = ({ src }: Foto): Foto | null => (src === LOGO.src ? LOGO_BLANCO : null);
/** La sigla del ministerio: va en el pie y es el logo del panel, porque el ministerio es quien lo maneja. */
export const MIOB: Foto = { src: '/img/logo/miob-color-m.webp', alt: '', ancho: 341, alto: 220 };
export const logoDe = (c: Pick<Contenido, 'logo'>): Foto => c.logo ?? LOGO;

export const MAX_LOGOS = 6, MAX_NOMBRE_LOGO = 24;
const mayor = ({ src, srcSet }: Foto) => srcSet?.split(', ').map((x) => x.split(' ')).sort((a, b) => parseInt(b[1]) - parseInt(a[1]))[0][0] ?? src;

/** calado: el mismo logo en un solo color y con el árbol recortado. De ahí salen el blanco y el negro; del de color, el árbol se perdería dentro de la O. */
export type LogoListo = Pick<LogoExtra, 'id' | 'nombre' | 'oscuro'> & { src: string; calado?: string };
const incluido = (id: string, nombre: string, archivo = id): LogoListo => ({ id, nombre, src: `/img/logo/${archivo}-color.webp`, calado: `/img/logo/${archivo}-blanco.webp` });
/** Los que trae el editor sin subir nada. El primero es el de la web, en grande; conserva su id de antes para que los diseños guardados tomen el logo con el «II». Los originales están en marca/logo. */
export const INCLUIDOS = [incluido('sin-ministerio', 'Oasis de Bendición II', 'oasis-ii'), incluido('completo', 'Con «Ministerio»'), incluido('o', 'Solo la O'), incluido('miob', 'MIOB')];

/** Los logos para diseñar, en su tamaño más grande. "subido" es false si la web sigue con el de siempre. */
export type Logos = { principal: string; calado?: string; versiones: LogoListo[]; subido: boolean };
export const logosDe = (c: Pick<Contenido, 'logo' | 'logos'>): Logos => ({
  ...(c.logo ? { principal: mayor(c.logo) } : { principal: INCLUIDOS[0].src, calado: INCLUIDOS[0].calado }), subido: !!c.logo,
  versiones: [...INCLUIDOS, ...(c.logos ?? []).map(({ id, nombre, foto, oscuro }) => ({ id, nombre, src: mayor(foto), ...(oscuro && { oscuro }) }))],
});
