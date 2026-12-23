import type { Metadata } from 'next';
import { Efectos } from '@/components/Efectos';
import { NuestraFe } from '@/components/NuestraFe';
import { Vista } from '@/components/panel/Vista';
import { leerBorrador } from '@/servidor/borrador';
import { exigirEquipo } from '@/servidor/sesion';
import '../../../fe/fe.css';
import '../../../vista.css';

export const metadata: Metadata = { title: 'Vista previa', robots: { index: false, follow: false } };

/** Nuestra fe con el borrador, solo para el equipo. "marco": dentro del panel, quieta y por partes. Sin él, completa y con su movimiento. */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ marco?: string }> }) {
  await exigirEquipo();
  const { marco } = await searchParams, borrador = await leerBorrador();
  if (!borrador) return null;
  const { contenido } = borrador;
  if (marco !== undefined) return <Vista inicial={contenido} pagina="fe" />;
  return <><NuestraFe contenido={contenido} /><Efectos /></>;
}
