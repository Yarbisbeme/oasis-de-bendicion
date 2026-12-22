import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { Reserva } from '@/components/panel/Reserva';
import { leerReserva } from '@/servidor/reserva';
import { exigirEquipo } from '@/servidor/sesion';

export default async function PaginaReserva() {
  const yo = await exigirEquipo();
  const reserva = await leerReserva();
  if (!reserva) return <><Cabeza titulo="Reserva" /><Vacio titulo="La reserva no está instalada" texto="Falta crear sus tablas en la base de datos. Las instrucciones están en el README del proyecto." /></>;
  return <Reserva {...reserva} admin={yo.rol === 'admin'} />;
}
