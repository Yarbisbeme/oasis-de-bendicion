import { redirect } from 'next/navigation';
import { Equipo } from '@/components/panel/Equipo';
import { exigirEquipo } from '@/servidor/sesion';
import { clienteSesion } from '@/servidor/supabase';

export default async function PaginaEquipo() {
  const yo = await exigirEquipo();
  if (yo.rol !== 'admin') redirect('/panel');
  const { data, error } = await (await clienteSesion()).from('perfiles').select('id, nombre, correo, rol, activo').order('nombre');
  if (error) throw new Error('No se pudo leer el equipo.');
  return <Equipo personas={data} yo={yo.id} />;
}
