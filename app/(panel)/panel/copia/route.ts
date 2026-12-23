import { CUBO_IG } from '@/contenido/instagram';
import { conPermiso } from '@/servidor/sesion';
import { clienteSesion, clienteServidor } from '@/servidor/supabase';

/* La base puede devolver menos filas de las pedidas: se sigue hasta que no quede ninguna. */
const TROZO = 1000;

/** Todo lo que hace falta para reconstruir la web. No incluye las cuentas del equipo ni ninguna clave. */
export async function GET() {
  const no = (error: string, status: number) => Response.json({ error }, { status });
  if (!(await conPermiso('admin'))) return no('Solo un administrador puede descargar la copia.', 403);
  const almacen = clienteServidor()?.storage;
  if (!almacen) return no('Falta SUPABASE_SECRET_KEY en el servidor.', 500);
  const base = await clienteSesion();

  const [borrador, versiones, reserva, instagram, asistente, plantillas] = await Promise.all([
    base.from('borrador').select('contenido').single(),
    base.from('versiones').select('contenido, revision, publicado').order('id', { ascending: false }).limit(20),
    base.from('reserva').select('tipo, datos, aprobado, usado, creado').order('id'),
    base.from('instagram').select('texto, medios, estado, enlace, publicado, creado').neq('estado', 'enviando').order('id'),
    base.from('asistente').select('perfil').single(),
    base.from('plantillas').select('nombre, datos, creada').order('id'),
  ]);
  if (borrador.error || versiones.error) return no('No se pudo leer el contenido.', 502);
  // PGRST205: la reserva todavía no está instalada
  if (reserva.error && reserva.error.code !== 'PGRST205') return no('No se pudo leer la reserva.', 502);

  if (instagram.error && instagram.error.code !== 'PGRST205') return no('No se pudieron leer las publicaciones de Instagram.', 502);
  if (asistente.error && asistente.error.code !== 'PGRST205') return no('No se pudo leer lo que sabe el asistente.', 502);
  if (plantillas.error && plantillas.error.code !== 'PGRST205') return no('No se pudieron leer las plantillas de diseño.', 502);

  const visitas: { dia: string; tipo: string; valor: string; total: number }[] = [];
  for (let i = 0; ;) {
    const { data, error } = await base.from('visitas').select('dia, tipo, valor, total').order('dia').order('tipo').order('valor').range(i, i + TROZO - 1);
    if (error) return no('No se pudieron leer las visitas.', 502);
    visitas.push(...data);
    if (!data.length) break;
    i += data.length;
  }

  const archivos: { nombre: string; peso: number; cubo?: string }[] = [];
  for (const cubo of ['medios', CUBO_IG]) {
    for (let i = 0; ;) {
      const { data, error } = await almacen.from(cubo).list('', { limit: TROZO, offset: i, sortBy: { column: 'name', order: 'asc' } });
      if (error) return no('No se pudo leer la lista de archivos.', 502);
      archivos.push(...data.filter((a) => a.id).map((a) => ({ nombre: a.name, peso: Number(a.metadata?.size ?? 0), ...(cubo !== 'medios' && { cubo }) })));
      if (!data.length) break;
      i += data.length;
    }
  }
  const direccion = (cubo: string) => almacen.from(cubo).getPublicUrl('').data.publicUrl.replace(/\/*$/, '/');

  return Response.json({
    formato: 1,
    creada: new Date().toISOString(),
    medios: direccion('medios'),
    // lo de Instagram que todavía no se ha borrado: lo pendiente y las miniaturas
    medios_instagram: direccion(CUBO_IG),
    borrador: borrador.data.contenido,
    versiones: versiones.data.reverse(),
    reserva: reserva.data ?? [],
    instagram: instagram.data ?? [],
    asistente: asistente.data?.perfil ?? null,
    plantillas: plantillas.data ?? [],
    visitas,
    archivos,
  });
}
