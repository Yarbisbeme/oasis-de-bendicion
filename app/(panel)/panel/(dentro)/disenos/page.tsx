import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { Disenos } from '@/components/panel/Disenos';
import { leerPublicado } from '@/contenido';
import { hoy } from '@/contenido/actividades';
import { deLaWeb, fechaDe, fotosDeLaWeb } from '@/contenido/diseno';
import { logoDe } from '@/contenido/logo';
import { leerPlantillas } from '@/servidor/plantillas';
import { exigirEquipo } from '@/servidor/sesion';

export default async function PaginaDisenos() {
  const yo = await exigirEquipo();
  const [guardadas, web] = await Promise.all([leerPlantillas(yo), leerPublicado()]);
  if (!guardadas) return <><Cabeza titulo="Diseños" /><Vacio titulo="Los diseños no están instalados" texto="Falta crear su tabla en la base de datos. Las instrucciones están en el README del proyecto." /></>;
  return <Disenos guardadas={guardadas} admin={yo.rol === 'admin'} traidos={deLaWeb(web)} fotos={fotosDeLaWeb(web)} logo={logoDe(web).src} hoy={fechaDe(hoy())} />;
}
