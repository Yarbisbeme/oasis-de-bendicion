import { Editor } from '@/components/panel/Editor';
import { leerPublicado } from '@/contenido';
import { conClave } from '@/servidor/asistente';
import { leerBorrador } from '@/servidor/borrador';
import { miAviso } from '@/servidor/avisos';
import { leerAutores, leerMios } from '@/servidor/mios';
import { exigirEquipo } from '@/servidor/sesion';
import { clienteSesion } from '@/servidor/supabase';

/** A quién le llega el aviso cuando esta persona avisa a los demás. */
async function losDemas(yo: string) {
  const { data } = await (await clienteSesion()).from('perfiles').select('nombre, rol').eq('activo', true).neq('id', yo).order('nombre');
  return (data ?? []).map((p) => ({ nombre: p.nombre as string, admin: p.rol === 'admin' }));
}

export default async function PanelInicio() {
  const yo = await exigirEquipo();
  const [borrador, publicado, aviso, mios, autores, demas] = await Promise.all([
    leerBorrador(), leerPublicado(), yo.rol === 'editor' ? miAviso(yo.id) : null, leerMios(), leerAutores(), losDemas(yo.id),
  ]);
  if (!borrador) return null;
  return (
    <Editor inicial={borrador.contenido} revision={borrador.revision} publicado={publicado} admin={yo.rol === 'admin'} conIA={conClave()} aviso={aviso}
      yo={{ id: yo.id, nombre: yo.nombre }} mios={mios} autores={autores} demas={demas} />
  );
}
