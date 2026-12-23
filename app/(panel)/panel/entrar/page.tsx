import { redirect } from 'next/navigation';
import { FormAcceso } from '@/components/panel/Acceso';
import { Instalar } from '@/components/panel/Instalar';
import { Puerta } from '@/components/panel/Puerta';
import { quienEs } from '@/servidor/sesion';
import { configurado } from '@/servidor/supabase';

export default async function Entrar() {
  if (await quienEs()) redirect('/panel');
  const listo = configurado();
  return (
    <Puerta titulo="Entrar al panel" intro={listo ? undefined : 'El panel todavía no está conectado a su base de datos. La web sigue funcionando con su contenido de siempre.'}>
      {listo && <><FormAcceso /><Instalar clase="texto instalar" /></>}
    </Puerta>
  );
}
