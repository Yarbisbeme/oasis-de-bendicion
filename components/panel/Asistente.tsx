'use client';

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { guardarPerfil } from '@/app/(panel)/panel/(dentro)/asistente/acciones';
import { CAMPOS, type CampoPerfil, type Perfil } from '@/contenido/asistente';
import type { leerAsistente } from '@/servidor/asistente';
import { BotonEmpieza, ConversacionPagina } from './AlLado';
import { Cabeza } from './Cabeza';
import { Campo } from './Campo';
import { Partes } from './Partes';
import { useParte } from './paso';
import './asistente.css';

/** proxima: el nombre de la actividad publicada más cercana, si hay una. */
type Props = NonNullable<Awaited<ReturnType<typeof leerAsistente>>> & { conClave: boolean; proxima: string | null };
const VER = ['conversar', 'sabe'] as const;
type Ver = (typeof VER)[number];
type Ultimo = { cuando: string; autor: string | null } | null;

/** Primero lo que cambia cada semana; lo que casi nunca se toca, al final. Las fechas no se escriben aquí: salen de las actividades. */
const ORDEN: CampoPerfil[] = ['ahora', 'voz', 'publico', 'si', 'no', 'biblia'];
const AYUDA: Partial<Record<CampoPerfil, string>> = { biblia: 'Si lo dejas vacío, usa la Reina-Valera 1960.' };
/** Pasado este tiempo sin cambios, la conversación lo recuerda: lo de cada semana se queda viejo. */
const VIEJO = 14;
const cuando = (iso: string) => new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long', timeZone: 'America/Santo_Domingo' }).format(new Date(iso));
const dias = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);

const Flecha = () => <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" /></svg>;

/**
 * Una sola conversación: la misma que se abre al lado de los textos, aquí a todo lo ancho. Lo que sabe de la iglesia es la otra parte.
 * En el celular se pasa de una a otra con la barra de abajo; en computadora van juntas, lo que sabe en una columna a la derecha.
 */
export function Asistente({ perfil: inicial, revision: revInicial, actualizado, autor, conClave, proxima }: Props) {
  // la parte va en la dirección: «atrás» vuelve de Lo que sabe a la conversación
  const [ver, setVer] = useParte<Ver>('ver', VER, 'conversar');
  const [abierto, setAbierto] = useState<CampoPerfil | null>(null);
  const [guardado, setGuardado] = useState<Perfil>(inicial);
  const [revision, setRevision] = useState(revInicial);
  const [ultimo, setUltimo] = useState<Ultimo>(actualizado ? { cuando: actualizado, autor } : null);

  const abrir = (k: CampoPerfil) => { setVer('sabe'); setAbierto(k); scrollTo({ top: 0 }); };
  const viejo = ultimo ? dias(ultimo.cuando) : 0;
  // lo de cada semana, como una opción más: vacío o sin cambios en mucho tiempo
  const recuerda = !guardado.ahora?.trim() ? 'Está vacío' : viejo >= VIEJO ? `Sin cambios hace ${viejo} días` : null;

  const empezar = (
    <div className="c-empieza">
      <h2>¿Qué escribimos hoy?</h2>
      <div className="c-opciones">
        <BotonEmpieza texto="" deja="Un texto para Instagram sobre ">Texto para una publicación<Flecha /></BotonEmpieza>
        <BotonEmpieza texto="Ideas para publicar esta semana">Ideas para esta semana<Flecha /></BotonEmpieza>
        <BotonEmpieza texto="" deja="Etiquetas para una publicación sobre ">Etiquetas para una publicación<Flecha /></BotonEmpieza>
        {proxima && <BotonEmpieza texto={`Un mensaje para invitar a «${proxima}»`}>Invitar a «{proxima}»<Flecha /></BotonEmpieza>}
        {recuerda && <button type="button" onClick={() => abrir('ahora')}><span>Contarle lo que está pasando<small>{recuerda}</small></span><Flecha /></button>}
      </div>
    </div>
  );

  return (
    <>
      <Cabeza titulo="Asistente" />
      {!conClave && <p className="aviso">Falta la clave de la IA. En Vercel tiene que estar también para Preview si quieres probarlo en una vista previa.</p>}
      <div className="asistente" data-ver={ver}>
        <ConversacionPagina empezar={empezar} />
        <LoQueSabe guardado={guardado} revision={revision} ultimo={ultimo} abierto={abierto} setAbierto={setAbierto}
          alGuardar={(p, r) => { setGuardado(p); setRevision(r); setUltimo({ cuando: new Date().toISOString(), autor: null }); }}
          alCambiarOtro={(p, r) => { setGuardado(p); setRevision(r); setUltimo(null); }} />
      </div>
      <Partes etiqueta="Asistente" actual={ver} elegir={(v, reemplazar, paso) => setVer(v as Ver, reemplazar, paso)} items={[
        { clave: 'conversar', nombre: 'Conversar', breve: 'Textos, ideas y etiquetas' },
        { clave: 'sabe', nombre: 'Lo que sabe', breve: 'Lo que la web no dice de la iglesia' },
      ]} />
    </>
  );
}

type PropsSabe = {
  guardado: Perfil; revision: number; ultimo: Ultimo;
  abierto: CampoPerfil | null; setAbierto: (k: CampoPerfil | null) => void;
  alGuardar: (p: Perfil, revision: number) => void; alCambiarOtro: (p: Perfil, revision: number) => void;
};

/** Cada cosa en una fila con lo que dice; se abre una a la vez para cambiarla. Lo que no se guardó se queda escrito al pasar a otra. */
function LoQueSabe({ guardado, revision, ultimo, abierto, setAbierto, alGuardar, alCambiarOtro }: PropsSabe) {
  const [borradores, setBorradores] = useState<Perfil>({});
  const [error, setError] = useState(''), [recien, setRecien] = useState(false);
  const [guardando, empezarGuardar] = useTransition();
  const fila = useRef<HTMLFormElement>(null);
  const valor = (k: CampoPerfil) => borradores[k] ?? guardado[k] ?? '';
  const cambiado = (k: CampoPerfil) => borradores[k] !== undefined && borradores[k] !== (guardado[k] ?? '');
  const sinGuardar = ORDEN.some(cambiado);

  // lo escrito se pierde al cerrar la pestaña: el navegador pregunta antes
  useEffect(() => {
    if (!sinGuardar) return;
    const antes = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', antes);
    return () => removeEventListener('beforeunload', antes);
  }, [sinGuardar]);

  // en el celular el teclado taparía la lista: solo se pone el cursor con ratón y teclado
  useEffect(() => {
    if (abierto && !matchMedia('(pointer:coarse)').matches) fila.current?.querySelector<HTMLElement>('textarea, input')?.focus({ preventScroll: true });
  }, [abierto]);

  const cerrar = (k: CampoPerfil) => {
    setBorradores((b) => { const c = { ...b }; delete c[k]; return c; });
    setAbierto(null); setError('');
  };

  /** Se guarda solo esta fila. Si otra persona guardó antes, lo suyo se queda en las demás y esta se vuelve a mandar. */
  const guardar = (k: CampoPerfil) => (e: FormEvent) => {
    e.preventDefault();
    const mio = valor(k);
    empezarGuardar(async () => {
      try {
        let base = guardado, rev = revision;
        for (let intento = 0; intento < 2; intento++) {
          const nuevo = { ...base, [k]: mio }, r = await guardarPerfil(nuevo, rev);
          if (r.ok) { alGuardar(nuevo, r.revision); cerrar(k); setRecien(true); return; }
          if (!r.otro) { setError(r.error); return; }
          const suyo = r.otro.perfil[k] ?? '';
          alCambiarOtro(r.otro.perfil, r.otro.revision);
          // si los dos cambiaron esta misma, se enseña lo suyo antes de pisarlo
          if (suyo !== (base[k] ?? '') && suyo !== mio) {
            setError(`Otra persona cambió esto mientras escribías. Lo suyo:\n${suyo || '(lo dejó vacío)'}\nSi guardas, queda lo tuyo.`);
            return;
          }
          base = r.otro.perfil; rev = r.otro.revision;
        }
        setError('No se pudo guardar. Inténtalo otra vez.');
      } catch { setError('No hay conexión. Inténtalo otra vez.'); }
    });
  };

  return (
    <section className="sabe" aria-labelledby="sabe-titulo">
      <h2 id="sabe-titulo">Lo que sabe</h2>
      <p className="sabe-intro">Lo que la web no dice. Lo demás lo lee solo.</p>
      <div className="sabe-filas">
        {ORDEN.map((k) => abierto === k ? (
          <form key={k} ref={fila} className="sabe-abierta" onSubmit={guardar(k)}>
            <Campo texto={CAMPOS[k].nombre} valor={valor(k)} max={CAMPOS[k].max} largo={k !== 'biblia'} ejemplo={CAMPOS[k].ejemplo} ayuda={AYUDA[k]}
              cambiar={(v) => { setBorradores((b) => ({ ...b, [k]: v })); setRecien(false); }} />
            <div className="acciones">
              <button className="boton fuerte" disabled={guardando || !cambiado(k)} aria-busy={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
              <button type="button" className="texto" disabled={guardando} onClick={() => cerrar(k)}>{cambiado(k) ? 'Descartar' : 'Cerrar'}</button>
            </div>
            <p className="error" role="alert">{error}</p>
          </form>
        ) : (
          <button key={k} type="button" className="sabe-fila" onClick={() => { setAbierto(k); setError(''); }}>
            <span>
              <b>{CAMPOS[k].nombre}{cambiado(k) && <i>Sin guardar</i>}</b>
              <span className={valor(k).trim() ? undefined : 'vacia'}>{valor(k).trim().split('\n')[0] || 'Vacío'}</span>
            </span>
            <Flecha />
          </button>
        ))}
      </div>
      <small role="status">{recien ? 'Guardado. El próximo pedido ya lo usa.' : ultimo?.autor && !sinGuardar ? `Lo cambió ${ultimo.autor} el ${cuando(ultimo.cuando)}.` : ''}</small>
    </section>
  );
}
