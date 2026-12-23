import { cuando, esFecha, hoy, sumarDias } from './actividades';
import { hora } from './horario';

/* La hora de una publicación programada. Se elige y se muestra en la de Santo Domingo, que no cambia en todo el año. */

const HUSO = 4 * 3600000;
/** Con menos tiempo es mejor publicarla ya. */
const MINIMO = 2 * 60000;
export const MAX_DIAS_PROGRAMADA = 60;

export const aInstante = (fecha: string, h: string) => new Date(Date.parse(`${fecha}T${h}:00Z`) + HUSO);
export function deInstante(iso: string) {
  const local = new Date(Date.parse(iso) - HUSO).toISOString();
  return { fecha: local.slice(0, 10), hora: local.slice(11, 16) };
}

/** Por qué no sirve esa fecha, o null. */
export function problemaHora(fecha: string, h: string, ahora = new Date()) {
  if (!esFecha(fecha) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(h)) return 'Elige el día y la hora.';
  if (aInstante(fecha, h).getTime() < ahora.getTime() + MINIMO) return 'Esa hora ya pasó. Elige una más tarde.';
  if (fecha > sumarDias(hoy(ahora), MAX_DIAS_PROGRAMADA)) return `Se puede programar hasta ${MAX_DIAS_PROGRAMADA} días antes.`;
  return null;
}

/** Termina en "m.", así que no lleva otro punto detrás. Sin "dia" escribe siempre la fecha completa. "hoy a las 7:00 p. m.", "mañana a la 1:00 p. m." o "jueves 31 de diciembre a las 9:00 p. m." */
export function diceHora(iso: string, dia: string | null = hoy()) {
  const { fecha, hora: h } = deInstante(iso), [horas, minutos] = h.split(':').map(Number);
  const cual = fecha === dia ? 'hoy' : dia && fecha === sumarDias(dia, 1) ? 'mañana' : cuando({ inicio: fecha });
  return `${cual} a ${horas % 12 === 1 ? 'la' : 'las'} ${hora(horas * 60 + minutos)}`;
}
