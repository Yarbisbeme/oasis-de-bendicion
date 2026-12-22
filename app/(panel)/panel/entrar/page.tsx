import { redirect } from 'next/navigation';
import { FormAcceso } from '@/components/panel/Acceso';
import { Puerta } from '@/components/panel/Puerta';
import { quienEs } from '@/servidor/sesion';
import { configurado } from '@/servidor/supabase';

export default async function Entrar() {
  if (await quienEs()) redirect('/panel');
  const listo = configurado();
  return (
    <Puerta
      titulo={<>Qué bueno <em>verte</em></>}
      intro={listo ? 'Entra para cambiar las fotos, los horarios y los textos de la web.' : 'El panel todavía no está conectado a su base de datos. La web sigue funcionando con su contenido de siempre.'}
      pie={<a className="volver" href="/">← Volver a la web</a>}
    >
      {listo && <FormAcceso />}
    </Puerta>
  );
}
