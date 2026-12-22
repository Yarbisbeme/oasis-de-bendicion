'use client';

import { useActionState, useState } from 'react';
import { cambiarClave, entrar } from '@/app/(panel)/panel/acciones';

function Clave({ nombre, texto, uso, ayuda }: { nombre: string; texto: string; uso: string; ayuda?: string }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="campo">
      <label htmlFor={nombre}>{texto}</label>
      <div className="con-boton">
        <input id={nombre} name={nombre} type={ver ? 'text' : 'password'} autoComplete={uso} required aria-describedby={ayuda ? `${nombre}-a` : undefined} />
        <button type="button" onClick={() => setVer(!ver)} aria-pressed={ver}>{ver ? 'Ocultar' : 'Ver'}</button>
      </div>
      {ayuda && <small id={`${nombre}-a`}>{ayuda}</small>}
    </div>
  );
}

export function FormAcceso() {
  const [estado, accion, espera] = useActionState(entrar, null);
  return (
    <form action={accion} className="acceso">
      <div className="campo"><label htmlFor="correo">Correo</label><input id="correo" name="correo" type="email" autoComplete="username" required /></div>
      <Clave nombre="clave" texto="Clave" uso="current-password" />
      <p className="error" role="alert">{estado?.error}</p>
      <button className="boton fuerte" disabled={espera}>{espera ? 'Entrando…' : 'Entrar'}</button>
      <small>¿Olvidaste tu clave? Un administrador puede darte una nueva desde Equipo.</small>
    </form>
  );
}

export function FormClave() {
  const [estado, accion, espera] = useActionState(cambiarClave, null);
  return (
    <form action={accion} className="acceso">
      <Clave nombre="actual" texto="Clave actual" uso="current-password" />
      <Clave nombre="nueva" texto="Clave nueva" uso="new-password" ayuda="Al menos 10 letras o números. Una frase corta funciona bien." />
      <p className="error" role="alert">{estado?.error}</p>
      <button className="boton fuerte" disabled={espera}>{espera ? 'Guardando…' : 'Guardar clave'}</button>
    </form>
  );
}
