'use client';

import { useId, useState, useTransition, type FormEvent } from 'react';
import { guardarPerfil, pedirAlAsistente } from '@/app/(panel)/panel/(dentro)/asistente/acciones';
import { CAMPOS, MAX_PEDIDO, PEDIDOS, tiposPedido, type CampoPerfil, type Perfil, type TipoPedido } from '@/contenido/asistente';
import type { leerAsistente } from '@/servidor/asistente';
import { Cabeza } from './Cabeza';
import { Campo } from './Campo';
import './asistente.css';

type Props = NonNullable<Awaited<ReturnType<typeof leerAsistente>>> & { conClave: boolean };

/** Primero lo que cambia cada semana; lo que casi nunca se toca, al final. */
const ORDEN: CampoPerfil[] = ['ahora', 'fechas', 'voz', 'publico', 'si', 'no', 'biblia'];
const cuando = (iso: string) => new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'America/Santo_Domingo' }).format(new Date(iso));

export function Asistente({ perfil: inicial, revision: revInicial, actualizado, autor, conClave }: Props) {
  const [tipo, setTipo] = useState<TipoPedido>('instagram');
  const [pedido, setPedido] = useState('');
  const [respuesta, setRespuesta] = useState<{ texto: string; modelo: string } | null>(null);
  const [errorPedido, setErrorPedido] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [pensando, empezarPedido] = useTransition();

  const [perfil, setPerfil] = useState<Perfil>(inicial);
  const [guardado, setGuardado] = useState<Perfil>(inicial);
  const [revision, setRevision] = useState(revInicial);
  const [ultimo, setUltimo] = useState<{ cuando: string; autor: string | null } | null>(actualizado ? { cuando: actualizado, autor } : null);
  const [recien, setRecien] = useState(false);
  const [errorPerfil, setErrorPerfil] = useState('');
  const [guardando, empezarGuardar] = useTransition();
  const idPedido = useId();

  const cambiado = ORDEN.some((k) => (perfil[k] ?? '') !== (guardado[k] ?? ''));
  const info = PEDIDOS[tipo];

  const pedir = (e?: FormEvent) => {
    e?.preventDefault();
    setCopiado(false);
    empezarPedido(async () => {
      try {
        const r = await pedirAlAsistente(tipo, pedido);
        if (r.ok) { setRespuesta({ texto: r.texto, modelo: r.modelo }); setErrorPedido(''); } else setErrorPedido(r.error);
      } catch { setErrorPedido('No hay conexión. Inténtalo otra vez.'); }
    });
  };

  const copiar = async () => {
    if (!respuesta) return;
    try { await navigator.clipboard.writeText(respuesta.texto); setCopiado(true); } catch { setCopiado(false); }
  };

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    empezarGuardar(async () => {
      try {
        const r = await guardarPerfil(perfil, revision);
        if (!r.ok) { setErrorPerfil(r.error); return; }
        setErrorPerfil(''); setRevision(r.revision); setGuardado(perfil); setUltimo(null); setRecien(true);
      } catch { setErrorPerfil('No hay conexión. Inténtalo otra vez.'); }
    });
  };

  return (
    <>
      <Cabeza titulo="Asistente" meta="Escribe con la voz de la iglesia. Ya conoce lo publicado en la web y las últimas publicaciones de Instagram." />

      <section className="bloque as-pedir" aria-label="Pedir al asistente">
        {!conClave && <p className="aviso">Falta la clave de NVIDIA en este entorno. En Vercel, NVIDIA_API_KEY tiene que estar marcada también para Preview si quieres probarlo en una vista previa.</p>}
        <div className="pestanas" role="group" aria-label="Qué necesitas">
          {tiposPedido.map((t) => <button key={t} type="button" aria-pressed={t === tipo} onClick={() => setTipo(t)}>{PEDIDOS[t].nombre}</button>)}
        </div>
        <form className="as-form" onSubmit={pedir}>
          <div className="campo">
            <label htmlFor={idPedido}>{info.pista}</label>
            <textarea id={idPedido} rows={3} maxLength={MAX_PEDIDO} placeholder={info.ejemplo} value={pedido} onChange={(e) => setPedido(e.target.value)} />
          </div>
          <div className="acciones">
            <button className="boton fuerte" disabled={pensando || !conClave || (tipo !== 'ideas' && !pedido.trim())} aria-busy={pensando}>{pensando ? 'Escribiendo…' : 'Escribir'}</button>
            <small>No escribas datos personales de nadie: NVIDIA puede guardar lo que recibe.</small>
          </div>
        </form>
        <p className="error" role="alert">{errorPedido}</p>
        <div role="status" aria-live="polite">
          {respuesta && (
            <div className={pensando ? 'as-respuesta viejo' : 'as-respuesta'}>
              <p>{respuesta.texto}</p>
              <div className="acciones">
                <button type="button" className="boton" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</button>
                <button type="button" className="texto" disabled={pensando} onClick={() => pedir()}>Otra versión</button>
                <small>Revísalo antes de publicar. Respondió {respuesta.modelo.split('/').pop()}.</small>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="bloque" aria-labelledby="as-sabe">
        <h2 id="as-sabe">Lo que sabe de la iglesia</h2>
        <p className="nota">La misión, la visión, los valores, lo que creemos, los horarios, los ministerios y las actividades los toma solo de lo publicado, junto con las fechas especiales de los próximos días. Aquí va lo que la web no dice.</p>
        <form className="as-perfil" onSubmit={guardar}>
          {ORDEN.map((k) => (
            <Campo key={k} texto={CAMPOS[k].nombre} valor={perfil[k] ?? ''} max={CAMPOS[k].max} largo={k !== 'biblia'} ejemplo={CAMPOS[k].ejemplo}
              ayuda={k === 'ahora' ? 'Cámbialo cada semana: temas, campañas, lo que les gusta a los jóvenes.' : k === 'fechas' ? 'Una por línea.' : k === 'biblia' ? 'Si lo dejas vacío, usa la Reina-Valera 1960.' : undefined}
              cambiar={(v) => setPerfil((p) => ({ ...p, [k]: v }))} />
          ))}
          <div className="acciones as-guardar">
            <button className="boton fuerte" disabled={guardando || !cambiado} aria-busy={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
            <small role="status">{cambiado ? 'Hay cambios sin guardar.' : recien ? 'Guardado. El próximo pedido ya lo usa.' : ultimo ? `Lo cambió ${ultimo.autor ?? 'alguien del equipo'} el ${cuando(ultimo.cuando)}.` : ''}</small>
          </div>
          <p className="error" role="alert">{errorPerfil}</p>
        </form>
      </section>
    </>
  );
}
