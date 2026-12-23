import type { ReactNode } from 'react';
import { AlLado } from '@/components/panel/AlLado';
import { Barra } from '@/components/panel/Barra';
import { exigirEquipo } from '@/servidor/sesion';
import { salir } from '../acciones';

export default async function DentroLayout({ children }: { children: ReactNode }) {
  const yo = await exigirEquipo();
  return (
    <div className="dentro">
      <Barra admin={yo.rol === 'admin'} nombre={yo.nombre} salir={salir} />
      <AlLado><main className="hoja">{children}</main></AlLado>
    </div>
  );
}
