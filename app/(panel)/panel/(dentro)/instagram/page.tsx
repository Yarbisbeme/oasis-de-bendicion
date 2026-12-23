import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { Instagram } from '@/components/panel/Instagram';
import { leerInstagram } from '@/servidor/instagram';
import { exigirEquipo } from '@/servidor/sesion';

/** Preparar varias fotos en Instagram puede tardar más de lo normal. */
export const maxDuration = 60;

export default async function PaginaInstagram() {
  const yo = await exigirEquipo();
  const datos = await leerInstagram();
  if (!datos) return <><Cabeza titulo="Instagram" /><Vacio titulo="Instagram no está instalado" texto="Falta crear sus tablas en la base de datos. Las instrucciones están en el README del proyecto." /></>;
  return <Instagram {...datos} admin={yo.rol === 'admin'} />;
}
