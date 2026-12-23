import { fecha, hoy, MESES, partes, sumarDias } from './actividades';

/* Las fechas que una iglesia evangélica en República Dominicana suele tener en cuenta para sus publicaciones.
   Las de Semana Santa cambian cada año y se calculan; las demás son fijas o caen en un domingo concreto. */

type Fecha = { fecha: string; nombre: string };

/** Domingo de Resurrección (algoritmo de Meeus para el calendario gregoriano). */
export function pascua(anio: number) {
  const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return fecha(Date.UTC(anio, mes - 1, dia));
}

const diaSemana = (f: string) => new Date(`${f}T12:00:00Z`).getUTCDay();
/** El último domingo de un mes (0 a 11). */
const ultimoDomingo = (anio: number, mes: number) => { let f = fecha(Date.UTC(anio, mes + 1, 0)); while (diaSemana(f) !== 0) f = sumarDias(f, -1); return f; };
/** El primer domingo de Adviento: cuatro domingos antes de Navidad. */
const adviento = (anio: number) => { let f = `${anio}-12-24`; while (diaSemana(f) !== 0) f = sumarDias(f, -1); return sumarDias(f, -21); };

function delAnio(anio: number): Fecha[] {
  const p = pascua(anio), fija = (mmdd: string, nombre: string) => ({ fecha: `${anio}-${mmdd}`, nombre });
  return [
    fija('01-01', 'Año Nuevo'),
    fija('01-06', 'Día de Reyes'),
    fija('01-26', 'Natalicio de Juan Pablo Duarte'),
    fija('02-14', 'Día del Amor y la Amistad'),
    fija('02-27', 'Día de la Independencia Nacional'),
    { fecha: sumarDias(p, -7), nombre: 'Domingo de Ramos' },
    { fecha: sumarDias(p, -2), nombre: 'Viernes Santo' },
    { fecha: p, nombre: 'Domingo de Resurrección' },
    { fecha: sumarDias(p, 49), nombre: 'Pentecostés' },
    { fecha: ultimoDomingo(anio, 4), nombre: 'Día de las Madres en República Dominicana' },
    { fecha: ultimoDomingo(anio, 6), nombre: 'Día de los Padres en República Dominicana' },
    fija('08-16', 'Día de la Restauración'),
    fija('10-31', 'Día de la Reforma Protestante'),
    fija('11-06', 'Día de la Constitución'),
    { fecha: adviento(anio), nombre: 'Primer domingo de Adviento' },
    fija('12-24', 'Nochebuena'),
    fija('12-25', 'Navidad'),
    fija('12-31', 'Fin de año'),
  ];
}

/** "sábado 8 de enero" */
export const escrita = (f: string) => {
  const [, m, d] = partes(f);
  return `${['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][diaSemana(f)]} ${d} de ${MESES[m]}`;
};

/** Las fechas de los próximos días, la más cercana primero. */
export function proximas(dias = 45, dia = hoy()) {
  const anio = partes(dia)[0], hasta = sumarDias(dia, dias);
  return [...delAnio(anio), ...delAnio(anio + 1)].filter((x) => x.fecha >= dia && x.fecha <= hasta).sort((a, b) => a.fecha.localeCompare(b.fecha));
}
