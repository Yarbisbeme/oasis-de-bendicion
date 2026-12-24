'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { APP } from '@/contenido/iglesia';
import { abrirHojaBaja, useHojaBaja } from './HojaBaja';
import { instalarYa, modo, oir, PASOS, type Modo } from './Instalar';
import './instalar.css';

/** Cuándo se vio por última vez. Pasado ese tiempo, si sigue sin instalar, se vuelve a ofrecer una vez. */
const CLAVE = 'panel-instalar-visto', OTRA_VEZ = 30 * 24 * 60 * 60 * 1000, ESPERA = 1200;

const visto = () => { try { return Date.now() - Number(localStorage.getItem(CLAVE) || 0) < OTRA_VEZ; } catch { return false; } };
const recordar = () => { try { localStorage.setItem(CLAVE, String(Date.now())); } catch { /* sin almacenamiento sale en cada visita */ } };

/** Solo en el celular: iPhone, iPad y Android, con la barra abajo. En computadora queda el botón del menú. */
function enCelular(cual: Modo) {
  if (!matchMedia('(max-width: 899px)').matches) return false;
  return cual === 'iphone' || cual === 'android' || (cual === 'directo' && /Android/.test(navigator.userAgent));
}

/**
 * Al abrir el panel en el celular, si todavía no está instalado, sube de la barra una hoja que ofrece instalarlo.
 * En Android con Chrome instala con un toque; en iPhone y en otros navegadores dice los pasos.
 * Sale una vez: al cerrarla, por la razón que sea, no vuelve hasta dentro de un mes.
 */
export function AvisoInstalar() {
  const cual = useSyncExternalStore(oir, modo, () => 'no' as Modo);
  const [abierta, poner] = useHojaBaja('instalar');
  const salio = useRef(false), titulo = useRef<HTMLHeadingElement>(null);
  const toca = cual !== 'no' && typeof window !== 'undefined' && enCelular(cual);

  // espera a que la página se asiente y no se pone encima de otra hoja ni de una ventana abierta
  useEffect(() => {
    if (!toca || salio.current || visto()) return;
    const t = setTimeout(() => {
      if (document.querySelector('.barra.abierta, .hoja-baja.abierta, dialog[open]')) return;
      salio.current = true;
      abrirHojaBaja('instalar');
    }, ESPERA);
    return () => clearTimeout(t);
  }, [toca]);

  useEffect(() => {
    if (abierta) { titulo.current?.focus(); return; }
    if (salio.current) recordar();
  }, [abierta]);

  // si se instala mientras está abierta, se va sola
  useEffect(() => { if (cual === 'no' && abierta) poner(false); }, [cual, abierta, poner]);

  if (!salio.current && !abierta) return null;
  const cerrar = () => poner(false);
  const instalar = async () => { await instalarYa(); poner(false); };
  const pasos = cual === 'iphone' || cual === 'android' ? PASOS[cual] : null;

  return (
    <>
      <div className={abierta ? 'fondo-bajo instalar-fondo abierto' : 'fondo-bajo instalar-fondo'} aria-hidden="true" onClick={cerrar} />
      <section className={abierta ? 'hoja-baja instalar-hoja abierta' : 'hoja-baja instalar-hoja'} role="dialog" aria-labelledby="aviso-instalar-t" inert={!abierta}>
        <div className="instalar-cabeza">
          <img src="/img/icono-panel-192.png" width={192} height={192} alt="" />
          <h2 id="aviso-instalar-t" ref={titulo} tabIndex={-1}>Instala el panel en tu celular</h2>
          <p>Queda en tu pantalla de inicio como <b>{APP.corto}</b> y se abre a pantalla completa.</p>
        </div>
        {pasos && <ol className="instalar-pasos">{pasos.map((p) => <li key={p}>{p}</li>)}</ol>}
        <div className="instalar-acciones">
          {pasos
            ? <button type="button" className="boton fuerte" onClick={cerrar}>Entendido</button>
            : <><button type="button" className="boton fuerte" onClick={instalar}>Instalar</button><button type="button" className="texto" onClick={cerrar}>Ahora no</button></>}
        </div>
        <small className="instalar-luego">Si lo dejas para luego, está en el menú de MIOB, abajo.</small>
      </section>
    </>
  );
}
