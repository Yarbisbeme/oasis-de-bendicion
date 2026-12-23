'use client';

import { useEffect, useState } from 'react';
import { guardarAjustesAvisos, probarAvisos, quitarAparato } from '@/app/(panel)/panel/acciones';
import { GRUPOS, type Grupo } from '@/contenido/avisos';
import type { Ajustes } from '@/servidor/notificaciones';
import { useBandeja } from './Bandeja';
import { Cabeza } from './Cabeza';
import { Instalar } from './Instalar';
import { useTelefono } from './telefono';
import './avisos.css';

const HORAS = Array.from({ length: 24 }, (_, h) => h);
const hora = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'a. m.' : 'p. m.'}`;
const DIA = new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long', timeZone: 'America/Santo_Domingo' });

/** Qué suena en el teléfono, cuándo no, y en qué aparatos. En el panel se ven todos los avisos igual. */
export function QueMeLlega({ ajustes, admin }: { ajustes: Ajustes; admin: boolean }) {
  const { clave } = useBandeja(), tel = useTelefono(clave);
  const [elegido, setElegido] = useState(ajustes), [error, setError] = useState(''), [nota, setNota] = useState(''), [ocupado, setOcupado] = useState('');
  const grupos = GRUPOS.filter((g) => admin || !g.soloAdmin);
  // al activar uno nuevo, el servidor trae la lista al día
  useEffect(() => { setElegido((e) => ({ ...e, aparatos: ajustes.aparatos })); }, [ajustes.aparatos]);

  async function guardar(nuevo: typeof elegido) {
    const antes = elegido;
    setElegido(nuevo); setError('');
    const r = await guardarAjustesAvisos({ telefono: nuevo.telefono, desde: nuevo.desde, hasta: nuevo.hasta }).catch(() => ({ ok: false as const, error: 'No hay conexión. Inténtalo otra vez.' }));
    if (!r.ok) { setElegido(antes); setError(r.error); }
  }
  const poner = (g: Grupo, si: boolean) => guardar({ ...elegido, telefono: { ...elegido.telefono, [g]: si } });

  async function hacer(cual: string, tarea: () => Promise<string | void>) {
    setOcupado(cual); setError(''); setNota('');
    try { const n = await tarea(); if (n) setNota(n); } catch { setError('No hay conexión. Inténtalo otra vez.'); }
    setOcupado('');
  }

  const cambiarAqui = (si: boolean) => hacer('aqui', async () => {
    if (si) { if (await tel.activar()) return 'Listo. Desde ahora te llegan aquí.'; return; }
    const endpoint = await tel.apagar(), suyo = elegido.aparatos.find((a) => a.endpoint === endpoint);
    if (suyo) { await quitarAparato(suyo.id); setElegido((e) => ({ ...e, aparatos: e.aparatos.filter((a) => a.id !== suyo.id) })); }
  });

  const quitar = (id: number) => hacer(`no${id}`, async () => {
    const r = await quitarAparato(id);
    if (!r.ok) { setError(r.error); return; }
    if (elegido.aparatos.find((a) => a.id === id)?.endpoint === tel.endpoint) await tel.apagar();
    setElegido((e) => ({ ...e, aparatos: e.aparatos.filter((a) => a.id !== id) }));
  });

  const aqui = tel.estado;
  return (
    <div className="que-llega">
      <Cabeza titulo="Qué me llega" meta="En el panel ves todos tus avisos. Aquí eliges cuáles suenan en el teléfono o en la computadora, aunque el panel esté cerrado." />

      <section aria-labelledby="ql-aqui">
        <h2 id="ql-aqui">Este aparato</h2>
        {aqui === null ? <p className="ql-nota">Revisando este aparato…</p>
          : aqui === 'no' ? <p className="ql-nota">Este navegador no puede recibir avisos. Los ves igual aquí en el panel.</p>
          : aqui === 'instalar' ? (
            <div className="ql-pasos">
              <p>En iPhone y iPad los avisos solo llegan con el panel instalado en la pantalla de inicio.</p>
              <ol>
                <li>Instala el panel: Compartir y luego «Agregar a inicio».</li>
                <li>Ábrelo desde su icono, vuelve a esta página y activa los avisos.</li>
              </ol>
              <Instalar clase="boton fuerte" />
            </div>
          ) : aqui === 'bloqueado' ? <p className="ql-nota">Este navegador tiene los avisos bloqueados para el panel. Permite las notificaciones de este sitio en los ajustes del navegador y vuelve aquí.</p>
          : (
            <>
              <label className="ql-fila">
                <span>Avisos en este aparato<small>{aqui === 'activo' ? 'Activados' : 'Al activarlos, el navegador te pide permiso'}</small></span>
                <input type="checkbox" role="switch" className="interruptor" checked={aqui === 'activo'} disabled={!!ocupado} aria-busy={ocupado === 'aqui'} onChange={(e) => cambiarAqui(e.target.checked)} />
              </label>
              {aqui === 'activo' && (
                <div className="ql-fila">
                  <span>¿No te llegan?<small>Llega uno de prueba en unos segundos</small></span>
                  <button type="button" className="texto" disabled={!!ocupado} aria-busy={ocupado === 'prueba'} onClick={() => hacer('prueba', async () => { const r = await probarAvisos(); if (!r.ok) setError(r.error); else return 'Enviado. Si no llega, revisa que el teléfono no esté en No molestar.'; })}>{ocupado === 'prueba' ? 'Mandando…' : 'Mandar uno de prueba'}</button>
                </div>
              )}
            </>
          )}
        {tel.error && <p className="error">{tel.error}</p>}
      </section>

      <section aria-labelledby="ql-suenan">
        <h2 id="ql-suenan">Suenan en el teléfono</h2>
        {grupos.map((g) => (
          <label key={g.id} className="ql-fila">
            <span>{g.nombre}<small>{g.detalle}</small></span>
            <input type="checkbox" role="switch" className="interruptor" checked={elegido.telefono[g.id]} onChange={(e) => poner(g.id, e.target.checked)} />
          </label>
        ))}
      </section>

      <section aria-labelledby="ql-noche">
        <h2 id="ql-noche">Silencio de noche</h2>
        <div className="ql-fila ql-horas">
          <label>De <select value={elegido.desde} onChange={(e) => guardar({ ...elegido, desde: Number(e.target.value) })}>{HORAS.map((h) => <option key={h} value={h}>{hora(h)}</option>)}</select></label>
          <label>a <select value={elegido.hasta} onChange={(e) => guardar({ ...elegido, hasta: Number(e.target.value) })}>{HORAS.map((h) => <option key={h} value={h}>{hora(h)}</option>)}</select></label>
        </div>
        <p className="ql-nota">{elegido.desde === elegido.hasta ? 'Con la misma hora no hay silencio: suenan a cualquier hora.' : `Lo que llegue en ese tiempo suena a las ${hora(elegido.hasta)}.`}</p>
      </section>

      {elegido.aparatos.length > 0 && (
        <section aria-labelledby="ql-aparatos">
          <h2 id="ql-aparatos">Tus aparatos</h2>
          {elegido.aparatos.map((a) => (
            <div key={a.id} className="ql-fila">
              <span>{a.nombre}{a.endpoint === tel.endpoint && ' (este)'}<small>Desde el {DIA.format(new Date(a.creado))}</small></span>
              <button type="button" className="texto" disabled={!!ocupado} aria-busy={ocupado === `no${a.id}`} onClick={() => quitar(a.id)}>{ocupado === `no${a.id}` ? 'Quitando…' : 'Quitar'}</button>
            </div>
          ))}
        </section>
      )}
      <p className="nota" role="status">{nota}</p>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
