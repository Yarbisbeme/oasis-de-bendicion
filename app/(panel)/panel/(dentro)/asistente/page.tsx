import { Asistente } from '@/components/panel/Asistente';
import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { leerPublicado } from '@/contenido';
import { vigentes } from '@/contenido/actividades';
import { conClave, leerAsistente } from '@/servidor/asistente';
import { exigirEquipo } from '@/servidor/sesion';

export default async function PaginaAsistente() {
  await exigirEquipo();
  const [datos, publicado] = await Promise.all([leerAsistente(), leerPublicado()]);
  if (!datos) return <><Cabeza titulo="Asistente" /><Vacio titulo="El asistente no está instalado" texto="Falta crear su tabla en la base de datos. Las instrucciones están en el README del proyecto." /></>;
  // las fechas salen de las actividades publicadas: la más cercana que todavía no terminó
  const proxima = vigentes(publicado.actividades)[0]?.nombre ?? null;
  return <Asistente {...datos} proxima={proxima} conClave={conClave()} />;
}
