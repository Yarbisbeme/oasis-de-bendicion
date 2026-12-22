'use client';

import { useEffect } from 'react';
import type { Ministerio } from '@/contenido/tipos';
import { iniciarBiblia } from '@/efectos/biblia';
import { iniciarMinisterios } from '@/efectos/ministerios';
import { iniciarPortada } from '@/efectos/portada';
import { iniciarScroll } from '@/efectos/scroll';

/* Se inician una sola vez por carga. Por eso entre páginas se navega con <a>, no con <Link>. */
let iniciado = false;

/** Da movimiento a la página ya dibujada. El orden importa: la Biblia fija su sección antes que los demás efectos. */
export function Efectos({ ministerios = [], visor }: { ministerios?: Ministerio[]; visor?: { siguiente: string; salir: string } }) {
  useEffect(() => {
    if (iniciado) return;
    iniciado = true;
    iniciarPortada();
    iniciarMinisterios(ministerios, visor);
    iniciarBiblia();
    iniciarScroll();
  }, [ministerios, visor]);
  return null;
}
