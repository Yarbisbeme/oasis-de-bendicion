import type { Contenido, Foto, LogoExtra } from './tipos';

/** El logo de siempre: se usa mientras nadie suba uno. El equipo lo cambia en Menú y pie. */
export const LOGO: Foto = { src: '/img/w/logo-m.webp', alt: '', ancho: 190, alto: 180 };
export const logoDe = (c: Pick<Contenido, 'logo'>): Foto => c.logo ?? LOGO;

export const MAX_LOGOS = 6, MAX_NOMBRE_LOGO = 24;
const mayor = ({ src, srcSet }: Foto) => srcSet?.split(', ').map((x) => x.split(' ')).sort((a, b) => parseInt(b[1]) - parseInt(a[1]))[0][0] ?? src;

/** Los logos para diseñar, en su tamaño más grande. "subido" es false si la web sigue con el de siempre. */
export type Logos = { principal: string; versiones: (Pick<LogoExtra, 'id' | 'nombre' | 'oscuro'> & { src: string })[]; subido: boolean };
export const logosDe = (c: Pick<Contenido, 'logo' | 'logos'>): Logos => ({
  principal: mayor(logoDe(c)), subido: !!c.logo, versiones: (c.logos ?? []).map(({ id, nombre, foto, oscuro }) => ({ id, nombre, src: mayor(foto), ...(oscuro && { oscuro }) })),
});
