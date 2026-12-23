import { Editor } from '@/components/panel/Editor';
import { leerPublicado } from '@/contenido';
import { conClave } from '@/servidor/asistente';
import { leerBorrador } from '@/servidor/borrador';
import { exigirEquipo } from '@/servidor/sesion';

export default async function PanelInicio() {
  const yo = await exigirEquipo();
  const [borrador, publicado] = await Promise.all([leerBorrador(), leerPublicado()]);
  if (!borrador) return null;
  return <Editor inicial={borrador.contenido} revision={borrador.revision} publicado={publicado} admin={yo.rol === 'admin'} conIA={conClave()} />;
}
