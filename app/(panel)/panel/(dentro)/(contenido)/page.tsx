import { Editor } from '@/components/panel/Editor';
import { leerPublicado } from '@/contenido';
import { leerBorrador, leerVersiones } from '@/servidor/borrador';
import { exigirEquipo } from '@/servidor/sesion';

export default async function PanelInicio() {
  const yo = await exigirEquipo();
  const [borrador, publicado, versiones] = await Promise.all([leerBorrador(), leerPublicado(), leerVersiones()]);
  if (!borrador) return null;
  return <Editor inicial={borrador.contenido} revision={borrador.revision} publicado={publicado} ultima={versiones[0] ?? null} admin={yo.rol === 'admin'} />;
}
