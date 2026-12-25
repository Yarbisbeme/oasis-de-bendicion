/* Los avisos del panel: qué le llega a cada quien. Lo escribe la base (supabase/migrations/20261224140000_notificaciones.sql). */

export type Grupo = 'publicar' | 'fallo' | 'trabajo' | 'recordatorio' | 'web';

/** En el orden de «Qué me llega». porDefecto: si suena en el teléfono mientras la persona no elija. */
export const GRUPOS: { id: Grupo; nombre: string; detalle: string; soloAdmin?: boolean; porDefecto: boolean }[] = [
  { id: 'publicar', nombre: 'Lo que espera que publiques', detalle: 'Cambios de la web y publicaciones de Instagram', soloAdmin: true, porDefecto: true },
  { id: 'fallo', nombre: 'Algo falló o está por vencer', detalle: 'Publicaciones que no salieron y permisos de Meta', porDefecto: true },
  { id: 'trabajo', nombre: 'Lo que pasó con tu trabajo', detalle: 'Publicado, programado, quitado o aprobado, y lo que avisa el equipo', porDefecto: true },
  { id: 'recordatorio', nombre: 'Actividades que se acercan', detalle: '5 días antes de que empiecen', porDefecto: true },
  { id: 'web', nombre: 'La Reserva y la web sola', detalle: 'Propuestas, aprobadas y cambios automáticos', porDefecto: false },
];

export type Notificacion = { id: number; tipo: string; titulo: string; texto: string; enlace: string; creado: string; leido: boolean };

/** Lo que hace tocarla, dicho en el botón. */
export function accion(n: Pick<Notificacion, 'tipo' | 'enlace'>): string {
  if (n.enlace.startsWith('https://www.instagram.com/')) return 'Verla en Instagram';
  switch (n.tipo) {
    case 'aviso': return 'Revisar cambios';
    case 'compartido': return 'Ver los cambios';
    case 'ig_aprobar': return 'Revisar y publicar';
    case 'ig_fallo': case 'fb_fallo': return 'Ver qué pasó';
    case 'publicado': case 'web_sola': return 'Ver la web';
    case 'actividad': return 'Hacer el flyer';
    case 'reserva_propuesta': case 'reserva_vacia': case 'reserva_aprobada': return 'Abrir la Reserva';
    case 'permiso': return 'Ver qué hacer';
    default: return 'Abrir';
  }
}

/** Lo que pide que alguien haga algo: su botón se ve más. */
export const pideAlgo = (tipo: string) => ['aviso', 'ig_aprobar', 'ig_fallo', 'fb_fallo', 'actividad', 'permiso'].includes(tipo);

/** Lo que falló o vence: se marca en rojo. */
export const urgente = (tipo: string) => ['ig_fallo', 'fb_fallo', 'permiso'].includes(tipo);

/** Fuera del panel: la web o Instagram se abren aparte. */
export const esFuera = (enlace: string) => !enlace.startsWith('/panel');
