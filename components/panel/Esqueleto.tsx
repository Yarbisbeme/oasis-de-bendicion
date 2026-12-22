import type { ReactNode } from 'react';

const varios = (n: number, clase: string) => Array.from({ length: n }, (_, i) => <i key={i} className={`esqueleto ${clase}`} />);

/** Mientras llega una página: la forma de lo que viene, para que nada salte al aparecer. */
function Cargando({ children }: { children: ReactNode }) {
  return <div className="cargando" role="status"><span className="oculto">Cargando…</span>{children}</div>;
}

export const CargandoContenido = () => (
  <Cargando>
    <div className="esq-editor">
      <div className="esq-indice">{varios(7, 'renglon')}</div>
      <div className="cargando"><i className="esqueleto frase" /><div className="esq-fotos">{varios(8, 'foto')}</div></div>
    </div>
  </Cargando>
);

export const CargandoReserva = () => (
  <Cargando><i className="esqueleto frase" /><i className="esqueleto franja" /><div className="esq-fotos">{varios(4, 'foto')}</div></Cargando>
);

export const CargandoLista = () => (
  <Cargando><i className="esqueleto frase" /><div className="esq-lista">{varios(5, 'fila')}</div></Cargando>
);

export const CargandoMetricas = () => (
  <Cargando><i className="esqueleto frase" /><div className="esq-cifras">{varios(3, 'franja')}</div><i className="esqueleto grafica" /></Cargando>
);
