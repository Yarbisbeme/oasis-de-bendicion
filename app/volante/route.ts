/** La dirección de los volantes y su código QR: lleva a Inicio diciendo de dónde viene, para contarlo en Métricas. */
export function GET(pedido: Request) {
  return Response.redirect(new URL('/?utm_source=volante', pedido.url), 307);
}
