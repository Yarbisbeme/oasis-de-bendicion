import type { Contenido, FraseWeb } from './tipos';

export const MAX_FRASES = 12;
const INICIALES: FraseWeb[] = [{
  texto: 'No tienes que arreglar tu vida para venir. Ven, y deja que Dios la restaure. Todos aquí llegamos con una historia, y Jesús nos encontró en medio de ella.',
  destaca: 'Ven, y deja que Dios la restaure.',
}];

/** Las que escribe el equipo. */
export const frasesPropias = (c: Contenido) => c.frases ?? INICIALES;
/** Todas las que pueden salir: las del equipo y la que puso la reserva. */
export const frasesDe = (c: Contenido): FraseWeb[] => {
  const propias = frasesPropias(c);
  return c.frase && !propias.some((f) => f.texto === c.frase!.texto) ? [...propias, c.frase] : propias;
};
