import type { ReactNode } from 'react';

/** La entrada al panel: el mismo oscuro, foto real y versículo de la web, con el formulario al lado. */
export function Puerta({ titulo, intro, children, pie }: { titulo: ReactNode; intro?: ReactNode; children?: ReactNode; pie?: ReactNode }) {
  return (
    <div className="puerta">
      <aside className="puerta-foto">
        <img src="/img/ado2.jpg" width={1050} height={1400} alt="" fetchPriority="high" />
        <div className="puerta-marca">
          <a href="/" className="puerta-logo"><img src="/img/w/logo-m.webp" width={190} height={180} alt="Oasis de Bendición, volver a la web" /></a>
          <p className="puerta-verso">“Y todo lo que hagáis, hacedlo de corazón, como para el Señor.”<span>Colosenses 3:23</span></p>
        </div>
      </aside>
      <main className="puerta-lado">
        <div className="puerta-caja">
          <p className="etiqueta"><span className="punto" aria-hidden="true" />Panel de la web</p>
          <h1>{titulo}</h1>
          {intro && <p className="intro">{intro}</p>}
          {children}
          {pie && <div className="puerta-pie">{pie}</div>}
        </div>
      </main>
    </div>
  );
}
