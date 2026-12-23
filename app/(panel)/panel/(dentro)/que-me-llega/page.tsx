import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { QueMeLlega } from '@/components/panel/QueMeLlega';
import { leerAjustes } from '@/servidor/notificaciones';
import { exigirEquipo } from '@/servidor/sesion';

export default async function PaginaQueMeLlega() {
  const yo = await exigirEquipo();
  const ajustes = await leerAjustes(yo);
  if (!ajustes) return <><Cabeza titulo="Qué me llega" /><Vacio titulo="Los avisos no están instalados" texto="Falta crear sus tablas en la base de datos. Las instrucciones están en el README del proyecto." /></>;
  return <QueMeLlega ajustes={ajustes} admin={yo.rol === 'admin'} />;
}
