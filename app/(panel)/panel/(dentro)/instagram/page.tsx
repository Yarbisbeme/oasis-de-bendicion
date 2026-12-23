import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { Instagram } from '@/components/panel/Instagram';
import { leerPublicado } from '@/contenido';
import { hoy } from '@/contenido/actividades';
import { deLaWeb, fechaDe, fotosDeLaWeb, ideasDe } from '@/contenido/diseno';
import { deDiseno } from '@/contenido/plantillas';
import { logoDe } from '@/contenido/logo';
import { conClave } from '@/servidor/asistente';
import { leerInstagram } from '@/servidor/instagram';
import { leerPlantillas } from '@/servidor/plantillas';
import { exigirEquipo } from '@/servidor/sesion';

/** Después de pulsar Publicar, el servidor sigue hasta que Instagram termina. */
export const maxDuration = 300;

export default async function PaginaInstagram() {
  const yo = await exigirEquipo();
  const [datos, web, guardadas] = await Promise.all([leerInstagram(), leerPublicado(), leerPlantillas(yo)]);
  if (!datos) return <><Cabeza titulo="Instagram" /><Vacio titulo="Instagram no está instalado" texto="Falta crear sus tablas en la base de datos. Las instrucciones están en el README del proyecto." /></>;
  const traidos = deLaWeb(web), fotos = fotosDeLaWeb(web);
  return <Instagram {...datos} admin={yo.rol === 'admin'} conIA={conClave()} web={{ traidos, fotos, ideas: ideasDe(traidos, fotos).map(({ d, chica }) => ({ hoja: deDiseno(d), chica })), guardadas, logo: logoDe(web).src, hoy: fechaDe(hoy()) }} />;
}
