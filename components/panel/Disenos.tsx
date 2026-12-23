'use client';

import dynamic from 'next/dynamic';
import { useState, useTransition } from 'react';
import { borrarPlantilla } from '@/app/(panel)/panel/(dentro)/disenos/acciones';
import type { Diseno, FotoWeb, Traido } from '@/contenido/diseno';
import { conFoto, DE_LA_IGLESIA, llenar, type Guardada, type Plantilla } from '@/contenido/plantillas';
import { Cabeza } from './Cabeza';
import './disenos.css';

/* Diseños: primero se elige con qué se llena (una actividad, una reunión, un versículo) y luego la plantilla.
   Cada miniatura ya enseña cómo quedaría con esos datos. El editor se abre encima, a pantalla completa. */

const Lienzo = dynamic(() => import('./HojaDiseno').then((m) => m.Lienzo), { ssr: false, loading: () => <span className="ds-cargando" /> });
const Editor = dynamic(() => import('./EditorDiseno'), { ssr: false });

export type Web = { traidos: Traido[]; fotos: FotoWeb[]; logo: string; hoy: NonNullable<Diseno['fecha']> };
type Props = Web & { guardadas: Guardada[]; admin: boolean };

export function Disenos({ guardadas, admin, ...web }: Props) {
  const { traidos, fotos, logo, hoy } = web;
  const [cual, setCual] = useState<Traido | null>(traidos.find((t) => t.grupo === 'Actividades') ?? traidos[0] ?? null);
  const [eligiendo, setEligiendo] = useState(false);
  const [abierta, setAbierta] = useState<Plantilla | null>(null);
  const [error, setError] = useState(''), [borrando, empezar] = useTransition();
  const foto = fotos[0]?.grande ?? null;

  const lista = (p: Plantilla) => conFoto(llenar(p, cual, hoy), cual?.foto ?? foto);
  const grupos = [...new Set(traidos.map((t) => t.grupo))];
  const borrar = (g: Guardada) => {
    if (!confirm(`¿Borrar la plantilla «${g.nombre}»? No se puede deshacer.`)) return;
    setError('');
    empezar(async () => { const r = await borrarPlantilla(g.id); if (!r.ok) setError(r.error); });
  };

  const miniatura = (p: Plantilla, clave: string, nombre: string, extra?: React.ReactNode) => (
    <li key={clave} className="ds-mini">
      <button type="button" onClick={() => setAbierta(lista(p))} aria-label={`Abrir «${nombre}»`}>
        <span className="ds-hoja" aria-hidden="true"><Lienzo p={lista(p)} formato="post" ancho={168} logo={logo} /></span>
      </button>
      <span className="ds-nombre">{nombre}{extra}</span>
    </li>
  );

  return (
    <>
      <Cabeza titulo="Diseños" />
      <section className="ds-galeria" aria-labelledby="ds-plantillas">
        <h2 id="ds-plantillas" className="ds-titulo">Plantillas</h2>
        <button type="button" className="ds-llena" aria-expanded={eligiendo} onClick={() => setEligiendo(!eligiendo)}>
          <span>Se llenan con</span><b>{cual?.nombre ?? 'Nada de la web'}</b><span className="ds-cambiar">{eligiendo ? 'Listo' : 'Cambiar'}</span>
        </button>
        {eligiendo && (
          <div className="ds-traer">
            {grupos.map((g) => (
              <div key={g}>
                <h3>{g}</h3>
                {traidos.filter((t) => t.grupo === g).map((t) => (
                  <button key={t.nombre + t.nota} type="button" aria-pressed={cual === t} onClick={() => { setCual(t); setEligiendo(false); }}><b>{t.nombre}</b>{t.nota && <span>{t.nota}</span>}</button>
                ))}
              </div>
            ))}
            <button type="button" className="texto" onClick={() => { setCual(null); setEligiendo(false); }}>Con los textos de ejemplo</button>
          </div>
        )}

        <ul className="ds-lista">{DE_LA_IGLESIA.map((p) => miniatura(p, p.id, p.nombre))}</ul>

        {guardadas.length > 0 && (
          <>
            <h2 className="ds-subtitulo">Guardadas por el equipo</h2>
            <ul className="ds-lista">
              {guardadas.map((g) => miniatura(g.plantilla, `g${g.id}`, g.nombre, (g.mia || admin) && (
                <button type="button" className="texto" disabled={borrando} onClick={() => borrar(g)}>Borrar</button>
              )))}
            </ul>
          </>
        )}
        <p className="error" role="alert">{error}</p>
      </section>
      {abierta && <Editor inicial={abierta} web={web} cual={cual} cerrar={() => setAbierta(null)} />}
    </>
  );
}
