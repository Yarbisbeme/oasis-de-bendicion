import { LOGO } from '@/contenido/logo';
import type { ReactNode } from 'react';

/** Entrar, Mi clave y errores: la barra de la web, el formulario en primer plano y un versículo al final, como cierra cada bloque de la web. */
export function Puerta({ titulo, intro, salida, children }: { titulo: ReactNode; intro?: ReactNode; salida?: ReactNode; children?: ReactNode }) {
  return (
    <div className="umbral">
      <header className="umbral-barra">
        <a href="/" className="umbral-logo"><img src={LOGO.src} width={LOGO.ancho} height={LOGO.alto} alt="Oasis de Bendición II, volver a la web" /></a>
        {salida ?? <a className="volver" href="/">Volver a la web</a>}
      </header>
      <main className="umbral-cuerpo">
        <h1>{titulo}</h1>
        {intro && <p className="umbral-intro">{intro}</p>}
        {children}
      </main>
      <p className="umbral-verso">“Y todo lo que hagáis, hacedlo de corazón, como para el Señor.” <span>Colosenses 3:23</span></p>
    </div>
  );
}
