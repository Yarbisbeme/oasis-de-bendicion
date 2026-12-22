import type { Contenido } from './tipos';
import { contenidoInicial } from './inicial';

/** Único punto de entrada al contenido. Cuando exista el panel, aquí se leerá de la base de datos. */
export async function leerContenido(): Promise<Contenido> {
  return contenidoInicial;
}
