import 'server-only';
import { updateTag } from 'next/cache';

/**
 * Después de cambiar algo desde el panel: la página que se ve vuelve a dibujarse con lo nuevo y las demás secciones
 * que el panel tenía cargadas por adelantado (Precarga) se olvidan, para que ninguna enseñe lo de antes.
 * Solo sirve dentro de una acción del servidor.
 */
export function alDia() {
  updateTag('panel');
}
