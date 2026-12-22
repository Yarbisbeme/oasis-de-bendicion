'use client';

import { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

/** El botón de un formulario que va al servidor: mientras responde, dice qué está haciendo. */
export function BotonEnvio({ className, espera, children }: { className?: string; espera: string; children: ReactNode }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending} aria-busy={pending}>{pending ? espera : children}</button>;
}

/** Va dentro de un <Link>: una línea que se mueve mientras llega la página. */
export function Llegando() {
  const { pending } = useLinkStatus();
  return <span className={pending ? 'llegando si' : 'llegando'} aria-hidden="true" />;
}
