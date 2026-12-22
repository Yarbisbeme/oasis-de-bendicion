import { Reserva } from '@/components/panel/Reserva';
import { leerReserva } from '@/servidor/reserva';
import { exigirEquipo } from '@/servidor/sesion';

export default async function PaginaReserva() {
  const yo = await exigirEquipo();
  const reserva = await leerReserva();
  if (!reserva) return <><h1>Reserva</h1><p className="vacio">Falta instalar la reserva en la base de datos.</p></>;
  return <Reserva {...reserva} admin={yo.rol === 'admin'} />;
}
