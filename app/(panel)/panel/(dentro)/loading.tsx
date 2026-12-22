/** Mientras llega la página: la forma de lo que viene, sin saltos al aparecer. */
export default function Cargando() {
  return (
    <div className="cargando" role="status" aria-live="polite">
      <span className="oculto">Cargando…</span>
      <i className="esqueleto t" /><i className="esqueleto l" />
      <div className="esqueleto-fila"><i className="esqueleto c" /><i className="esqueleto c" /><i className="esqueleto c" /></div>
      <i className="esqueleto g" />
    </div>
  );
}
