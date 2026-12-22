import type { Contenido, Foto } from './tipos';

/** El logo de siempre. El equipo lo puede cambiar en Menú y pie. */
export const LOGO: Foto = { src: '/img/w/logo-m.webp', alt: '', ancho: 190, alto: 180 };
export const logoDe = (c: Pick<Contenido, 'logo'>): Foto => c.logo ?? LOGO;
