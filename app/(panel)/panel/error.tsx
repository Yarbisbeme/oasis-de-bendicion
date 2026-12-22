'use client';

export default function ErrorPanel() {
  return (
    <main className="puerta-panel">
      <h1>Algo no respondió</h1>
      <p className="intro">La web sigue funcionando. Vuelve a cargar esta página en un momento; si sigue igual, puede que la base de datos esté en pausa.</p>
      <button className="boton fuerte" onClick={() => location.reload()}>Volver a cargar</button>
    </main>
  );
}
