import { Anton, Caveat, Dancing_Script, Montserrat, Oswald, Playfair_Display } from 'next/font/google';

/* Las letras del editor de Instagram, además de las dos de la iglesia. Cada una se descarga solo cuando un diseño la usa
   o cuando se abre la lista de letras. Los nombres de las variables se repiten en contenido/plantillas.ts (LETRAS). */

const montserrat = Montserrat({ subsets: ['latin'], variable: '--letra-montserrat', display: 'swap', preload: false });
const oswald = Oswald({ subsets: ['latin'], variable: '--letra-oswald', display: 'swap', preload: false });
const anton = Anton({ subsets: ['latin'], weight: '400', variable: '--letra-anton', display: 'swap', preload: false });
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--letra-playfair', display: 'swap', preload: false });
const caveat = Caveat({ subsets: ['latin'], variable: '--letra-caveat', display: 'swap', preload: false });
const dancing = Dancing_Script({ subsets: ['latin'], variable: '--letra-dancing', display: 'swap', preload: false });

export const letras = [montserrat, oswald, anton, playfair, caveat, dancing].map((l) => l.variable).join(' ');
