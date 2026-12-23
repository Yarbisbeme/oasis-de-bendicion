'use client';

import { useId, useState, useTransition, type FormEvent } from 'react';
import { agregarPieza, aprobarPieza, encenderAutomatico, quitarPieza, type Fallo } from '@/app/(panel)/panel/acciones';
import { esVideo } from '@/contenido/tipos';
import type { leerReserva, PiezaFoto, PiezaFrase } from '@/servidor/reserva';
import { Cabeza, Explica } from './Cabeza';
import { Hueco } from './Hueco';

type Props = NonNullable<Awaited<ReturnType<typeof leerReserva>>> & { admin: boolean };

const dia = (iso: string) => new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long', timeZone: 'America/Santo_Domingo' }).format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso));
const conComillas = (f: { texto: string; ref?: string }) => (f.ref ? `“${f.texto.replace(/^["“]|["”]$/g, '')}”` : f.texto);

export function Reserva({ activo, foto, frase, puestas, fecha, hayVersion, fotos, frases, admin }: Props) {
  const [error, setError] = useState('');
  const [ocupado, empezar] = useTransition();
  const [cual, setCual] = useState('');
  const esperando = (id: string) => ocupado && cual === id;
  const [texto, setTexto] = useState(''), [cita, setCita] = useState('');
  const idTexto = useId(), idCita = useId();
  const hacer = (id: string, accion: () => Promise<{ ok: true } | Fallo>, alTerminar?: () => void) => { setCual(id); empezar(async () => {
    try {
      const r = await accion();
      setError(r.ok ? '' : r.error);
      if (r.ok) alTerminar?.();
    } catch { setError('No hay conexión. Inténtalo otra vez.'); }
  }); };

  const estado = (p: PiezaFoto | PiezaFrase) => (!p.aprobado ? `Falta aprobarla. La propuso ${p.autor}` : puestas.includes(p.id) ? 'Está en la web' : p.usado ? `Se usó el ${dia(p.usado)}` : 'Sin usar');
  const botones = (p: PiezaFoto | PiezaFrase, nombre: string) => (
    <div className="acciones chicas">
      {admin && !p.aprobado && <button type="button" disabled={ocupado} aria-busy={esperando(`si${p.id}`)} aria-label={`Aprobar ${nombre}`} onClick={() => hacer(`si${p.id}`, () => aprobarPieza(p.id))}>{esperando(`si${p.id}`) ? 'Aprobando…' : 'Aprobar'}</button>}
      {(admin || !p.aprobado) && <button type="button" disabled={ocupado} aria-busy={esperando(`no${p.id}`)} aria-label={`Quitar ${nombre} de la reserva`} onClick={() => hacer(`no${p.id}`, () => quitarPieza(p.id))}>{esperando(`no${p.id}`) ? 'Quitando…' : 'Quitar'}</button>}
    </div>
  );
  const agotada = (lista: (PiezaFoto | PiezaFrase)[]) => lista.some((p) => p.aprobado) && lista.every((p) => !p.aprobado || p.usado || puestas.includes(p.id));

  const agregarFrase = (e: FormEvent) => {
    e.preventDefault();
    const ref = cita.trim();
    hacer('frase', () => agregarPieza({ tipo: 'frase', datos: ref ? { texto, ref } : { texto } }), () => { setTexto(''); setCita(''); });
  };

  return (
    <>
      <Cabeza titulo="Reserva" />
      <p className="error" role="alert">{error}</p>

      <section className="turno">
        <div>
          <h2>{!activo ? 'El cambio automático está apagado' : !hayVersion ? 'Empieza después de la primera publicación' : !foto && !frase ? 'No hay nada listo para cambiar' : fecha ? `Próximo cambio: ${dia(fecha)}` : 'Cambia en la próxima madrugada'}</h2>
          <p className="nota">{!activo ? 'La web se queda como está hasta que alguien publique.' : !hayVersion || foto || frase ? 'Si alguien publica antes, la cuenta de 7 días vuelve a empezar.' : 'Agrega fotos o frases, o aprueba las que están esperando.'}</p>
          <Explica>Si pasan 7 días sin publicar, la web cambia sola una foto de la portada y una de las frases con lo aprobado aquí. Nunca toca los horarios, los ministerios ni Nuestra fe.</Explica>
          {admin && <button type="button" className={activo ? 'boton' : 'boton fuerte'} disabled={ocupado} aria-busy={esperando('auto')} onClick={() => hacer('auto', () => encenderAutomatico(!activo))}>{esperando('auto') ? (activo ? 'Apagando…' : 'Encendiendo…') : activo ? 'Apagar el cambio automático' : 'Encender el cambio automático'}</button>}
        </div>
        {activo && hayVersion && (foto || frase) && (
          <div className="sigue">
            {foto && <img src={foto.datos.src} srcSet={foto.datos.srcSet} sizes="96px" alt="La próxima foto" />}
            {frase && <p>{conComillas(frase.datos)}{frase.datos.ref && <small>{frase.datos.ref}</small>}</p>}
          </div>
        )}
      </section>

      <section className="bloque" aria-labelledby="r-fotos">
        <h2 id="r-fotos">Fotos</h2>
        <p className="nota">Elige fotos que sirvan en cualquier semana, no de una fecha especial. Que quien aparece esté de acuerdo.</p>
        {agotada(fotos) && <p className="aviso">Ya se usaron todas las fotos. Se repetirán desde la más antigua, así que conviene agregar nuevas.</p>}
        <p className="nota" role="status">{esperando('foto') && 'Agregando la foto…'}</p>
        <div className="rejilla">
          <Hueco key={`nueva-${fotos.length}`} etiqueta="foto a la reserva" medio={null} sinAlt cambiar={(m) => { if (!esVideo(m)) hacer('foto', () => agregarPieza({ tipo: 'foto', datos: m })); }} />
          {fotos.map((p, i) => (
            <div key={p.id} className="pieza">
              <div className="marco"><img src={p.datos.src} srcSet={p.datos.srcSet} sizes="200px" alt={`Foto ${i + 1} de la reserva`} loading="lazy" /></div>
              <small>{estado(p)}</small>
              {botones(p, `la foto ${i + 1}`)}
            </div>
          ))}
        </div>
      </section>

      <section className="bloque" aria-labelledby="r-frases">
        <h2 id="r-frases">Frases y versículos</h2>
        <p className="nota">La que toque se suma a las frases de Contenido, que salen al azar debajo de la portada.</p>
        {agotada(frases) && <p className="aviso">Ya se usaron todas las frases. Se repetirán desde la más antigua, así que conviene agregar nuevas.</p>}
        <form className="nueva-frase" onSubmit={agregarFrase}>
          <div className="campo"><label htmlFor={idTexto}>Frase o versículo</label><textarea id={idTexto} rows={2} required maxLength={180} value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
          <div className="campo"><label htmlFor={idCita}>Cita bíblica, si es un versículo</label><input id={idCita} maxLength={40} placeholder="Salmo 23:1" value={cita} onChange={(e) => setCita(e.target.value)} /></div>
          <button className="boton fuerte" disabled={ocupado || !texto.trim()} aria-busy={esperando('frase')}>{esperando('frase') ? 'Agregando…' : 'Agregar'}</button>
        </form>
        <ul className="frases">
          {frases.map((p) => (
            <li key={p.id}>
              <div><b>{conComillas(p.datos)}</b><span>{p.datos.ref ? `${p.datos.ref}. ` : ''}{estado(p)}</span></div>
              {botones(p, `"${p.datos.texto.slice(0, 40)}"`)}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
