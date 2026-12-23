import type { ReactNode } from 'react';
import { AlLado } from '@/components/panel/AlLado';
import { AvisoInstalar } from '@/components/panel/AvisoInstalar';
import { Avisos } from '@/components/panel/Avisos';
import { Barra } from '@/components/panel/Barra';
import { leerAvisos } from '@/servidor/avisos';
import { exigirEquipo } from '@/servidor/sesion';
import { salir } from '../acciones';

export default async function DentroLayout({ children }: { children: ReactNode }) {
  const yo = await exigirEquipo(), admin = yo.rol === 'admin', avisos = await leerAvisos();
  return (
    <div className="dentro">
      <Barra admin={admin} nombre={yo.nombre} salir={salir} />
      <AlLado><main className="hoja">{admin && <Avisos iniciales={avisos} />}{children}</main></AlLado>
      <AvisoInstalar />
    </div>
  );
}
