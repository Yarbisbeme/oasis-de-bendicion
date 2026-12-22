'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useState, useTransition } from 'react';
import { agregarPersona, cambiarPersona, nuevaClave } from '@/app/(panel)/panel/acciones';
import { Cabeza } from './Cabeza';
import { Icono } from './Iconos';

const iniciales = (nombre: string) => nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

type Fila = { id: string; nombre: string; correo: string; rol: string; activo: boolean };

function ClaveUnaVez({ clave, para }: { clave: string; para: string }) {
  const [copiada, setCopiada] = useState(false);
  return (
    <div className="clave-nueva" role="status">
      <p><b>Clave temporal de {para}.</b> Envíasela en privado: no se vuelve a mostrar, y tendrá que cambiarla al entrar.</p>
      <code>{clave}</code>
      <button type="button" className="boton" onClick={() => navigator.clipboard.writeText(clave).then(() => setCopiada(true), () => {})}>{copiada ? <><Icono nombre="bien" />Copiada</> : 'Copiar'}</button>
    </div>
  );
}

export function Equipo({ personas, yo }: { personas: Fila[]; yo: string }) {
  const [estado, accion, espera] = useActionState(agregarPersona, null);
  const [clave, setClave] = useState<{ clave: string; para: string } | null>(null);
  const [error, setError] = useState('');
  const [ocupado, empezar] = useTransition();
  const router = useRouter();
  const cambiar = (id: string, cambio: Parameters<typeof cambiarPersona>[1]) => empezar(async () => {
    const r = await cambiarPersona(id, cambio);
    setError(r.ok ? '' : r.error);
    router.refresh();
  });
  return (
    <>
      <Cabeza titulo="Equipo" meta="Un editor prepara los cambios. Un administrador también los publica y maneja las cuentas." />
      <p className="error" role="alert">{error}</p>
      {clave && <ClaveUnaVez {...clave} />}
      <ul className="personas">
        {personas.map((p) => (
          <li key={p.id} className={p.activo ? 'persona' : 'persona apagada'}>
            <span className="avatar" aria-hidden="true">{iniciales(p.nombre)}</span>
            <div className="persona-dato">
              <b>{p.nombre}</b>
              <span>{p.correo}</span>
              {!p.activo && <span className="sin">Sin acceso</span>}
            </div>
            {p.id === yo ? <span className="persona-rol">Administrador, tú</span> : (
              <div className="persona-acciones">
                <select aria-label={`Permiso de ${p.nombre}`} value={p.rol} disabled={ocupado} onChange={(e) => cambiar(p.id, { rol: e.target.value as 'admin' | 'editor' })}>
                  <option value="editor">Editor</option><option value="admin">Administrador</option>
                </select>
                <button type="button" className="texto" disabled={ocupado} onClick={() => empezar(async () => {
                  const r = await nuevaClave(p.id);
                  setError(r.ok ? '' : r.error);
                  setClave(r.ok ? { clave: r.clave, para: p.nombre } : null);
                })}>Clave nueva</button>
                <button type="button" className={p.activo ? 'texto peligro' : 'texto'} disabled={ocupado} onClick={() => cambiar(p.id, { activo: !p.activo })}>{p.activo ? 'Quitar acceso' : 'Devolver acceso'}</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <section className="agregar-caja">
        <h2>Agregar a alguien</h2>
        <p className="nota">Se crea con una clave temporal que le envías tú en privado.</p>
        {estado?.clave && <ClaveUnaVez key={estado.clave} clave={estado.clave} para={estado.para!} />}
        <form action={accion} className="agregar">
          <div className="campo"><label htmlFor="nombre">Nombre</label><input id="nombre" name="nombre" required minLength={2} maxLength={80} autoComplete="off" /></div>
          <div className="campo"><label htmlFor="correo">Correo</label><input id="correo" name="correo" type="email" required autoComplete="off" /></div>
          <div className="campo"><label htmlFor="rol">Permiso</label><select id="rol" name="rol" defaultValue="editor"><option value="editor">Editor</option><option value="admin">Administrador</option></select></div>
          <button className="boton fuerte" disabled={espera}>{espera ? 'Creando…' : 'Crear cuenta'}</button>
        </form>
        <p className="error" role="alert">{estado?.error}</p>
      </section>
    </>
  );
}
