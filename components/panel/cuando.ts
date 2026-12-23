const DIA = new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long', timeZone: 'America/Santo_Domingo' });
const HORA = new Intl.DateTimeFormat('es-DO', { timeStyle: 'short', timeZone: 'America/Santo_Domingo' });

/** "3:40 p. m." si fue hoy; si no, "22 de diciembre, 3:40 p. m." */
export function cuando(iso: string) {
  const f = new Date(iso), d = DIA.format(f);
  return d === DIA.format(new Date()) ? `hoy, ${HORA.format(f)}` : `${d}, ${HORA.format(f)}`;
}
