import type { Reunion } from './tipos';

export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const;

export function hora(minutos: number) {
  const h = Math.floor(minutos / 60);
  return `${h % 12 || 12}:${String(minutos % 60).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

/** El día y la hora escritos salen siempre del dato, para que nunca se contradigan. */
export const conHorario = (r: Reunion): Reunion => ({ ...r, dia: DIAS[r.diaSemana], hora: hora(r.minutos) });

const enLista = (p: string[]) => (p.length < 2 ? p.join('') : `${p.slice(0, -1).join(', ')} y ${p.at(-1)}`);

/** "domingo 9:00 a. m., martes y jueves 7:30 p. m." */
export function resumenHorario(reuniones: Reunion[]) {
  const porHora = new Map<string, string[]>();
  for (const r of reuniones) porHora.set(r.hora, [...(porHora.get(r.hora) ?? []), r.dia.toLowerCase()]);
  return [...porHora].map(([h, dias]) => `${enLista(dias)} ${h}`).join(', ');
}

/** "Culto: domingo 9:00 a. m. y martes 7:30 p. m. Escuela bíblica: jueves 7:30 p. m." */
export function detalleHorario(reuniones: Reunion[]) {
  const porNombre = new Map<string, string[]>();
  for (const r of reuniones) porNombre.set(r.nombre, [...(porNombre.get(r.nombre) ?? []), `${r.dia.toLowerCase()} ${r.hora}`]);
  return [...porNombre].map(([n, v]) => `${n}: ${enLista(v)}`).join(' ');
}
