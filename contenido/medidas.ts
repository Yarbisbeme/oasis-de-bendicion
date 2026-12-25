/* Lo que la web puede contar. La web, el servidor y el panel usan estas mismas listas: nada fuera de ellas se guarda. */

/** Partes de Inicio en el orden en que se ven. Usan los nombres del panel; «Final» es el pie. */
export const SECCIONES = [
  ['#inicio', 'Portada'], ['#nosotros', 'Frase'], ['.hz', 'Invitaciones'], ['#reuniones', 'Reuniones'],
  ['#versiculo', 'Versículo'], ['.familia', 'Pastores'], ['#actividades', 'Actividades'], ['#ministerios', 'Ministerios'],
  ['#pasos', 'Primer paso'], ['footer', 'Final'],
] as const;
export const NOMBRES_SECCIONES = SECCIONES.map(([, n]) => n);

/** Toques que no son redes ni el mapa. */
export const TOQUES = [
  'Escríbenos', 'Menú', 'Nuestra fe', 'Actividades: calendario', 'Actividades: ver otra',
  'Primer paso: Reuniones', 'Primer paso: Nuestra fe', 'Primer paso: Ministerios', 'Primer paso: Escríbenos',
] as const;

/** Cuánto se quedan en una página, en tramos. Los segundos van aparte, para el promedio. */
export const TRAMOS: [hasta: number, nombre: string][] = [
  [10, 'Menos de 10 segundos'], [30, '10 a 30 segundos'], [60, '30 segundos a 1 minuto'],
  [180, '1 a 3 minutos'], [600, '3 a 10 minutos'], [Infinity, 'Más de 10 minutos'],
];
export const tramoDe = (s: number) => TRAMOS.find(([hasta]) => s < hasta)![1];

export const SIN_NADA = 'Sin bajar ni tocar', CON_ALGO = 'Bajó o tocó algo';
export const PRIMERA = 'Primera vez', VUELVE = 'Vuelve';

/** La dirección corta que va en los volantes. */
export const VOLANTE = '/volante';
