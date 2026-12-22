import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FormClave } from '@/components/panel/Acceso';
import { BotonEnvio, Llegando } from '@/components/panel/Espera';
import { Puerta } from '@/components/panel/Puerta';
import { quienEs } from '@/servidor/sesion';
import { salir } from '../acciones';

export default async function Clave() {
  const yo = await quienEs();
  if (!yo) redirect('/panel/entrar');
  const primera = yo.debeCambiarClave;
  return (
    <Puerta
      titulo={primera ? `Hola, ${yo.nombre.split(' ')[0]}` : 'Cambiar mi clave'}
      intro={primera ? 'Antes de empezar, cambia la clave que te dieron por una que solo tú conozcas.' : 'Al cambiarla se cierra tu sesión en los demás aparatos.'}
      salida={primera ? <form action={salir}><BotonEnvio className="volver" espera="Saliendo…">Salir</BotonEnvio></form> : <Link className="volver" href="/panel">Volver al panel<Llegando /></Link>}
    >
      <FormClave />
    </Puerta>
  );
}
