import type { ReactNode } from 'react';
import { AlLado } from '@/components/panel/AlLado';
import { AvisoInstalar } from '@/components/panel/AvisoInstalar';
import { Avisos } from '@/components/panel/Avisos';
import { Bandeja } from '@/components/panel/Bandeja';
import { Barra } from '@/components/panel/Barra';
import { Precarga } from '@/components/panel/Precarga';
import { SinParpadeo } from '@/components/panel/paso';
import { leerAvisos } from '@/servidor/avisos';
import { leerBandeja } from '@/servidor/notificaciones';
import { exigirEquipo } from '@/servidor/sesion';
import { clavePublica } from '@/servidor/telefono';
import { salir } from '../acciones';

export default async function DentroLayout({ children }: { children: ReactNode }) {
  const yo = await exigirEquipo(), admin = yo.rol === 'admin';
  const [avisos, bandeja] = await Promise.all([leerAvisos(), leerBandeja()]);
  return (
    <Bandeja inicial={bandeja} pendientes={avisos} clave={clavePublica()}>
      <div className="dentro">
        <Barra admin={admin} nombre={yo.nombre} salir={salir} />
        <AlLado><main className="hoja">{admin && <Avisos />}{children}</main></AlLado>
        <AvisoInstalar />
        <SinParpadeo />
        <Precarga admin={admin} />
      </div>
    </Bandeja>
  );
}
