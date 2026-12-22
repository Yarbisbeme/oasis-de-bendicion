import { hora } from './horario';
import type { Actividad } from './tipos';

/* Las fechas de las actividades son días de calendario, sin hora: se comparan con el día de hoy en Santo Domingo.
   Así una fecha nunca aparece un día antes, como pasa al guardarla en UTC. */

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const NUMEROS = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez'];
const DIA = 86400000;
const enSantoDomingo = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' });

/** "AAAA-MM-DD" de hoy en Santo Domingo. */
export const hoy = (ahora = new Date()) => enSantoDomingo.format(ahora);

/** [año, mes de 0 a 11, día]. */
export const partes = (f: string) => { const [a, m, d] = f.split('-').map(Number); return [a, m - 1, d] as const; };
const utc = (f: string) => { const [a, m, d] = partes(f); return Date.UTC(a, m, d); };
export const fecha = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const sumarDias = (f: string, n: number) => fecha(utc(f) + n * DIA);

/** Que exista de verdad: el 31 de febrero no. */
export const esFecha = (f: string) => /^\d{4}-\d{2}-\d{2}$/.test(f) && fecha(utc(f)) === f;

export const finDe = (a: Pick<Actividad, 'inicio' | 'fin'>) => a.fin ?? a.inicio;
export const dias = (a: Pick<Actividad, 'inicio' | 'fin'>) => Math.round((utc(finDe(a)) - utc(a.inicio)) / DIA) + 1;

export type Estado = 'proxima' | 'en-curso' | 'terminada';
export function estado(a: Actividad, dia = hoy()): Estado {
  if (finDe(a) < dia) return 'terminada';
  return a.inicio > dia ? 'proxima' : 'en-curso';
}

/** Las que se ven en la web: las que no han terminado, la más cercana primero. */
export const vigentes = (lista: Actividad[] | undefined, dia = hoy()) =>
  (lista ?? []).filter((a) => finDe(a) >= dia).sort((a, b) => a.inicio.localeCompare(b.inicio) || finDe(a).localeCompare(finDe(b)) || a.nombre.localeCompare(b.nombre));

/** Si alguna terminó ayer, la página guardada todavía la muestra. */
export const terminoAyer = (lista: Actividad[] | undefined, dia = hoy()) => (lista ?? []).some((a) => finDe(a) === sumarDias(dia, -1));

/** Lo único que va junto al nombre: la hora o cuánto dura. Las fechas van en el calendario. */
export function detalle(a: Actividad) {
  const n = dias(a), h = a.minutos === undefined ? '' : hora(a.minutos);
  const largo = n > 1 ? `${NUMEROS[n] ?? n} días` : '';
  return [largo, h].filter(Boolean).join(', ');
}

/** "sábado 8 de enero" o "del 30 de enero al 1 de febrero". Para lectores de pantalla y para el panel. */
export function cuando(a: Pick<Actividad, 'inicio' | 'fin'>) {
  const [, mi, di] = partes(a.inicio), [, mf, df] = partes(finDe(a));
  if (dias(a) === 1) return `${DIAS_SEMANA[new Date(utc(a.inicio)).getUTCDay()]} ${di} de ${MESES[mi]}`;
  return mi === mf ? `del ${di} al ${df} de ${MESES[mi]}` : `del ${di} de ${MESES[mi]} al ${df} de ${MESES[mf]}`;
}

export type Celda = { fecha: string; n: number; letra: string; tipo: 'actual' | 'otra' | 'libre'; nuevoMes: boolean };

/** La tira de días: el mes en que empieza la actividad y, si sigue en el siguiente, los días que ocupa allí y unos pocos más. */
export function tira(a: Actividad, todas: Actividad[]): Celda[] {
  const [an, mes] = partes(a.inicio), fin = finDe(a);
  const desde = fecha(Date.UTC(an, mes, 1));
  const ultimoDelMes = fecha(Date.UTC(an, mes + 1, 0));
  let hasta = ultimoDelMes;
  if (fin > ultimoDelMes) {
    const [af, mf] = partes(fin);
    const finDelSiguiente = fecha(Date.UTC(af, mf + 1, 0));
    const mas = sumarDias(fin, 6);
    hasta = mas < finDelSiguiente ? mas : finDelSiguiente;
  }
  const dentro = (x: Actividad, f: string) => f >= x.inicio && f <= finDe(x);
  const celdas: Celda[] = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    const [, m, d] = partes(f), nuevoMes = d === 1 && celdas.length > 0;
    celdas.push({
      fecha: f, n: d, nuevoMes,
      letra: nuevoMes ? MESES[m].slice(0, 3) : 'DLMMJVS'[new Date(utc(f)).getUTCDay()],
      tipo: dentro(a, f) ? 'actual' : todas.some((x) => x !== a && dentro(x, f)) ? 'otra' : 'libre',
    });
  }
  return celdas;
}

/** El título grande: el mes en que empieza, con mayúscula. */
export const mesDe = (a: Actividad) => { const m = MESES[partes(a.inicio)[1]]; return m[0].toUpperCase() + m.slice(1); };
