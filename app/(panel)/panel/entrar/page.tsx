import { redirect } from 'next/navigation';
import { FormAcceso } from '@/components/panel/Acceso';
import { quienEs } from '@/servidor/sesion';
import { configurado } from '@/servidor/supabase';

export default async function Entrar() {
  if (await quienEs()) redirect('/panel');
  return (
    <main className="puerta-panel">
      <img src="/img/w/logo-m.webp" width={190} height={180} alt="Ministerio Oasis de Bendición" />
      <h1>Panel de la web</h1>
      {configurado() ? <FormAcceso /> : <p className="intro">El panel todavía no está conectado a su base de datos.</p>}
      <a className="volver" href="/">Volver a la web</a>
    </main>
  );
}
