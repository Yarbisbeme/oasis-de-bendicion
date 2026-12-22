import { redirect } from 'next/navigation';
import { FormClave } from '@/components/panel/Acceso';
import { quienEs } from '@/servidor/sesion';
import { salir } from '../acciones';

export default async function Clave() {
  const yo = await quienEs();
  if (!yo) redirect('/panel/entrar');
  return (
    <main className="puerta-panel">
      <h1>{yo.debeCambiarClave ? `Hola, ${yo.nombre.split(' ')[0]}` : 'Mi clave'}</h1>
      <p className="intro">{yo.debeCambiarClave ? 'Antes de empezar, cambia la clave que te dieron por una que solo tú conozcas.' : 'Al cambiarla se cierra tu sesión en los demás aparatos.'}</p>
      <FormClave />
      {yo.debeCambiarClave ? <form action={salir}><button className="volver">Salir</button></form> : <a className="volver" href="/panel">Volver al panel</a>}
    </main>
  );
}
