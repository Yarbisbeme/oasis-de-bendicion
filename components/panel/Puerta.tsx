import type { ReactNode } from 'react';

/** Entrar, Mi clave y errores: la barra de la web, el formulario en primer plano y un versículo al final, como cierra cada bloque de la web. */
export function Puerta({ titulo, intro, salida, children }: { titulo: ReactNode; intro?: ReactNode; salida?: ReactNode; children?: ReactNode }) {
  return (
    <div className="puerta">
      <header className="puerta-barra">
        <a href="/" className="puerta-logo"><img src="/img/w/logo-m.webp" width={190} height={180} alt="Oasis de Bendición, volver a la web" /></a>
        {salida ?? <a className="volver" href="/">Volver a la web</a>}
      </header>
      <main className="puerta-cuerpo">
        <h1>{titulo}</h1>
        {intro && <p className="puerta-intro">{intro}</p>}
        {children}
      </main>
      <p className="puerta-verso">“Y todo lo que hagáis, hacedlo de corazón, como para el Señor.” <span>Colosenses 3:23</span></p>
    </div>
  );
}
