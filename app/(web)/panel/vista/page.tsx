import type { Metadata } from 'next';
import { Efectos } from '@/components/Efectos';
import { Inicio } from '@/components/Inicio';
import { Vista } from '@/components/panel/Vista';
import { textosDe } from '@/contenido/textos';
import { leerBorrador } from '@/servidor/borrador';
import { exigirEquipo } from '@/servidor/sesion';
import '../../inicio.css';
import '../../vista.css';

export const metadata: Metadata = { title: 'Vista previa', robots: { index: false, follow: false } };

/** La web con el borrador, solo para el equipo. "marco": dentro del panel, quieta y por partes. Sin él, completa y con su movimiento. */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ marco?: string }> }) {
  await exigirEquipo();
  const { marco } = await searchParams, borrador = await leerBorrador();
  if (!borrador) return null;
  const { contenido } = borrador;
  if (marco !== undefined) return <Vista inicial={contenido} pagina="inicio" />;
  const t = textosDe(contenido);
  return <><Inicio contenido={contenido} /><Efectos ministerios={contenido.ministerios} visor={{ siguiente: t.siguiente, salir: t.salir }} /></>;
}
