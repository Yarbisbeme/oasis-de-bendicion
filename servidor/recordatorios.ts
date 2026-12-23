import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cuando, hoy, sumarDias } from '@/contenido/actividades';
import type { Contenido } from '@/contenido/tipos';
import { quedan } from './meta';

/* Lo que revisa la tarea de cada mañana (app/automatico). Lo que ya avisó no lo repite: cada aviso lleva una clave. */

const ANTES = 5;
type Para = 'admins' | 'equipo';

const avisar = (db: SupabaseClient, para: Para, tipo: string, grupo: string, titulo: string, texto: string, enlace: string, clave: string) =>
  db.rpc('notificar_equipo', { p_para: para, p_tipo: tipo, p_grupo: grupo, p_titulo: titulo, p_texto: texto, p_enlace: enlace, p_clave: clave, p_una_vez: true })
    .then(({ error }) => { if (error && error.code !== 'PGRST202') console.error('Aviso de la mañana:', tipo, error.code); });

/** Las actividades que empiezan en los próximos 5 días: es el momento de hacer el flyer. */
function actividades(db: SupabaseClient, c: Contenido, dia: string) {
  const hasta = sumarDias(dia, ANTES);
  return (c.actividades ?? []).filter((a) => a.inicio > dia && a.inicio <= hasta).map((a) => {
    const faltan = Math.round((Date.parse(a.inicio) - Date.parse(dia)) / 86400000);
    return avisar(db, 'equipo', 'actividad', 'recordatorio', `${a.nombre}: ${cuando(a)}`,
      `${faltan === 1 ? 'Empieza mañana' : `Faltan ${faltan} días`}. En Instagram hay un diseño listo con sus datos para el flyer.`,
      '/panel/instagram#ig-ideas', `${a.nombre}:${a.inicio}`);
  });
}

/** Una semana antes de que venza el permiso de Meta, y otra vez el último día. */
async function permisos(db: SupabaseClient, dia: string) {
  const redes = [['Instagram', process.env.INSTAGRAM_TOKEN?.trim()], ['Facebook', process.env.FACEBOOK_TOKEN?.trim()]] as const;
  await Promise.all(redes.map(async ([red, token]) => {
    const d = token ? await quedan(token) : null;
    if (d === null || d > 7) return;
    // la fecha de vencimiento va en la clave: con un permiso nuevo se vuelve a avisar
    const vence = sumarDias(dia, d), ultimo = d <= 1;
    await avisar(db, 'admins', 'permiso', 'fallo', `El permiso de ${red} vence ${d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`}`,
      `Hay que generar uno nuevo en Meta y ponerlo en Vercel. Mientras tanto ${red} no publica.`, '/panel/instagram', `${red}:${vence}:${ultimo ? 1 : 7}`);
  }));
}

/** Después del cambio automático: qué cambió y si a la Reserva le queda con qué seguir. */
async function reserva(db: SupabaseClient, dia: string) {
  await avisar(db, 'admins', 'web_sola', 'web', 'La web cambió sola con lo de la Reserva', `Pasaron 7 días sin publicar: cambió una foto de la portada o una frase.`, '/', dia);
  const { data } = await db.from('reserva').select('tipo').eq('aprobado', true).is('usado', null);
  if (!data) return;
  const fotos = data.some((p) => p.tipo === 'foto'), frases = data.some((p) => p.tipo === 'frase');
  if (fotos && frases) return;
  const falta = !fotos && !frases ? 'fotos ni frases' : !fotos ? 'fotos' : 'frases';
  await avisar(db, 'equipo', 'reserva_vacia', 'web', `A la Reserva no le quedan ${falta} sin usar`, 'La próxima vez repite lo que ya salió. Propón más para que la web no se repita.', '/panel/reserva', dia);
}

/** cambio: la web acaba de cambiar sola. */
export async function recordar(db: SupabaseClient, contenido: Contenido, cambio: boolean) {
  const dia = hoy();
  await Promise.all([...actividades(db, contenido, dia), permisos(db, dia), cambio && reserva(db, dia)]);
}
