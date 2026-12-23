import type { CSSProperties, ReactNode } from 'react';

const varios = (n: number, clase: string) => Array.from({ length: n }, (_, i) => <i key={i} className={`esqueleto ${clase}`} />);

/** Un renglón que reserva el alto que tendrá el texto, en computadora y en el celular. */
const Texto = ({ pc, cel }: { pc: number; cel: number }) => <i className="esqueleto frase" style={{ '--pc': `${pc}px`, '--cel': `${cel}px` } as CSSProperties} />;

/* Mientras llega una página: usa la misma retícula que la página, para que al aparecer nada cambie de sitio ni de tamaño. */
function Cargando({ children }: { children: ReactNode }) {
  return <div className="cargando" role="status"><span className="oculto">Cargando…</span>{children}</div>;
}

export const CargandoContenido = () => (
  <Cargando>
    <div className="editor">
      <div className="esq-indice">{varios(12, 'renglon')}</div>
      <div className="zona">
        <Texto pc={24} cel={48} />
        <i className="esqueleto portada-esq" /><i className="esqueleto cinta-esq" />
        <div className="sub"><Texto pc={43} cel={68} /></div>
        <div className="muro">{[0, 1, 2].map((c) => <div key={c}><i className="esqueleto rotulo" />{varios(3, 'foto')}</div>)}</div>
      </div>
    </div>
  </Cargando>
);

export const CargandoReserva = () => (
  <Cargando><Texto pc={42} cel={63} /><i className="esqueleto franja" /><div className="rejilla">{varios(6, 'foto')}</div></Cargando>
);

export const CargandoInstagram = () => (
  <Cargando><Texto pc={21} cel={42} /><div className="ig"><i className="esqueleto ig-esq" /><div className="esq-lista">{varios(3, 'fila')}</div></div></Cargando>
);

export const CargandoLista = () => (
  <Cargando><Texto pc={21} cel={42} /><div className="esq-lista">{varios(5, 'fila')}</div></Cargando>
);

export const CargandoMetricas = () => (
  <Cargando>
    <Texto pc={41} cel={41} />
    <div className="esq-cifras"><i className="esqueleto" /><i className="esqueleto" /><i className="esqueleto" /></div>
    <i className="esqueleto grafica" />
  </Cargando>
);
