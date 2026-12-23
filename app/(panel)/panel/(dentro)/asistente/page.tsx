import { Asistente } from '@/components/panel/Asistente';
import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { conClave, leerAsistente } from '@/servidor/asistente';
import { exigirEquipo } from '@/servidor/sesion';

/** Algunos modelos tardan en escribir un texto largo. */
export const maxDuration = 60;

export default async function PaginaAsistente() {
  await exigirEquipo();
  const datos = await leerAsistente();
  if (!datos) return <><Cabeza titulo="Asistente" /><Vacio titulo="El asistente no está instalado" texto="Falta crear su tabla en la base de datos. Las instrucciones están en el README del proyecto." /></>;
  return <Asistente {...datos} conClave={conClave()} />;
}
