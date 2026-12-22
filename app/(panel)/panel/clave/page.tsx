import { redirect } from 'next/navigation';
import { FormClave } from '@/components/panel/Acceso';
import { Puerta } from '@/components/panel/Puerta';
import { quienEs } from '@/servidor/sesion';
import { salir } from '../acciones';

export default async function Clave() {
  const yo = await quienEs();
  if (!yo) redirect('/panel/entrar');
  const primera = yo.debeCambiarClave;
  return (
    <Puerta
      titulo={primera ? <>Hola, <em>{yo.nombre.split(' ')[0]}</em></> : <>Mi <em>clave</em></>}
      intro={primera ? 'Antes de empezar, cambia la clave que te dieron por una que solo tú conozcas.' : 'Al cambiarla se cierra tu sesión en los demás aparatos.'}
      pie={primera ? <form action={salir}><button className="volver">Salir</button></form> : <a className="volver" href="/panel">← Volver al panel</a>}
    >
      <FormClave />
    </Puerta>
  );
}
