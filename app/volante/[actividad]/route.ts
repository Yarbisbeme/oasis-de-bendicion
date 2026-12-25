/** El volante de una actividad: como /volante, pero dice cuál fue, para ver en Métricas qué volante funcionó. */
export async function GET(pedido: Request, { params }: { params: Promise<{ actividad: string }> }) {
  const { actividad } = await params, cual = /^[a-z0-9-]{1,60}$/.test(actividad) ? `&utm_campaign=${actividad}` : '';
  return Response.redirect(new URL(`/?utm_source=volante${cual}`, pedido.url), 307);
}
