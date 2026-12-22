'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { guardar, publicar } from '@/app/(panel)/panel/acciones';
import { portadaDe } from '@/contenido/portada';
import { claves, nombreZona, TEXTOS, textosDe, zonas, type Zona } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';
import type { Version } from '@/servidor/borrador';
import { Actividades } from './Actividades';
import { Cabeza } from './Cabeza';
import { Fe, Google, Invitaciones, MenuPie, Muro, NombreZona, Pasos, Pastores, Reuniones, Versiculo } from './Escenas';
import { FrasesWeb } from './FrasesWeb';
import { Ministerios } from './Ministerios';
import type { Parte } from './Vivo';

/** Dónde se ve cada parte, para que nadie tenga que adivinar qué está cambiando. */
function donde(c: Contenido, z: Zona) {
  const t = textosDe(c);
  return {
    muro: 'Lo primero que se ve al entrar: el título, el subtítulo y las fotos de detrás.',
    frase: 'El texto grande que se ilumina debajo de la portada. Si hay varias, cada vez que alguien entra sale una distinta.',
    paneles: `Los tres paneles: ${c.paneles.map((p) => p.titulo).join(', ').replace(/, ([^,]*)$/, ' y $1')}.`,
    reuniones: 'Los horarios cambian a la vez en la portada, en Reuniones, en el pie y en Google.',
    versiculo: 'El versículo que acompaña a la Biblia en 3D.',
    familia: `Las dos fotos de los pastores y lo que dice al lado, en la parte «${t.familiaTitulo}».`,
    actividades: `Retiros, vigilias, campañas: lo que viene. Van entre «${t.familiaTitulo}» y «${t.ministeriosTitulo}». Cuando no queda ninguna por delante, la sección no aparece.`,
    ministerios: `Las tarjetas de «${t.ministeriosTitulo}» y lo que se ve al abrirlas.`,
    pasos: 'Los cuatro cuadros del final de la página de inicio.',
    fe: `La página «${t.feTitulo}»: la foto, los textos y las listas.`,
    menu: 'Lo que se repite en todas las páginas: el menú de arriba y el pie.',
    google: 'Lo que sale al buscar la iglesia y al compartir la web. Google tarda unos días en actualizarlo.',
  }[z];
}
const ESCENAS: Record<Zona, (p: Parte) => ReactNode> = {
  muro: Muro, frase: FrasesWeb, paneles: Invitaciones, reuniones: Reuniones, versiculo: Versiculo, familia: Pastores,
  actividades: Actividades, ministerios: Ministerios, pasos: Pasos, fe: Fe, menu: MenuPie, google: Google,
};
/** Compara sin importar el orden de los campos: la base de datos los reordena. */
const huella = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

const parte = (c: Contenido, z: Zona) => {
  const t = textosDe(c);
  return [z === 'frase' ? [c.frase, c.frases] : z === 'muro' ? [c.muro, portadaDe(c)] : z in c ? c[z as keyof Contenido] : null, claves.filter((k) => TEXTOS[k].zona === z).map((k) => t[k].trim())];
};

type Props = { inicial: Contenido; revision: number; publicado: Contenido; ultima: Version | null; admin: boolean };
type Estado = 'guardado' | 'pendiente' | 'guardando' | 'error';
export type Cambia = (f: (c: Contenido) => void) => void;

export function Editor({ inicial, revision, publicado, ultima, admin }: Props) {
  const [c, setC] = useState(inicial);
  const [zona, setZona] = useState<Zona>('muro');
  const [estado, setEstado] = useState<Estado>('guardado');
  const [error, setError] = useState('');
  const [enWeb, setEnWeb] = useState(publicado);
  const [aviso, setAviso] = useState('');
  const [publicando, setPublicando] = useState(false);
  const [abriendo, setAbriendo] = useState(false);
  const actual = useRef(inicial), rev = useRef(revision), sucio = useRef(false), cerrado = useRef(false);
  const cola = useRef<Promise<boolean>>(Promise.resolve(true)), reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  const confirmar = useRef<HTMLDialogElement>(null), vista = useRef<HTMLFormElement>(null);

  /** Guarda lo pendiente, de uno en uno. Devuelve si todo quedó guardado. */
  const guardarYa = useCallback(() => {
    clearTimeout(reloj.current);
    cola.current = cola.current.then(async () => {
      if (!sucio.current) return true;
      if (cerrado.current) return false;
      sucio.current = false;
      setEstado('guardando');
      try {
        const r = await guardar(actual.current, rev.current);
        if (r.ok) { rev.current = r.revision; setError(''); setEstado(sucio.current ? 'pendiente' : 'guardado'); return true; }
        if (r.conflicto) cerrado.current = true;
        setError(r.error);
      } catch { setError('No hay conexión. Tus cambios siguen aquí; no cierres esta página.'); }
      sucio.current = true;
      setEstado('error');
      return false;
    });
    return cola.current;
  }, []);

  const cambiar: Cambia = useCallback((f) => {
    const copia = structuredClone(actual.current);
    f(copia);
    actual.current = copia;
    sucio.current = true;
    setC(copia); setAviso(''); setEstado('pendiente');
    clearTimeout(reloj.current);
    reloj.current = setTimeout(guardarYa, 900);
  }, [guardarYa]);

  useEffect(() => {
    const alSalir = (e: BeforeUnloadEvent) => { if (sucio.current) { guardarYa(); e.preventDefault(); } };
    addEventListener('beforeunload', alSalir);
    // al pasar a otra página del panel no hay aviso: se guarda
    return () => { removeEventListener('beforeunload', alSalir); if (sucio.current) guardarYa(); };
  }, [guardarYa]);

  // el aviso dura hasta que llega la vista previa; se suelta si se vuelve atrás o la carga se detiene
  useEffect(() => {
    if (!abriendo) return;
    const soltar = () => setAbriendo(false), reloj = setTimeout(soltar, 20000);
    addEventListener('pageshow', soltar);
    return () => { clearTimeout(reloj); removeEventListener('pageshow', soltar); };
  }, [abriendo]);
  async function verVista() {
    setAbriendo(true);
    if (await guardarYa()) vista.current?.submit(); else setAbriendo(false);
  }

  const cambiadas = zonas.filter((z) => huella(parte(c, z)) !== huella(parte(enWeb, z)));
  const textoEstado = { guardado: cambiadas.length ? 'Borrador guardado, sin publicar' : 'Igual que la web', pendiente: 'Guardando…', guardando: 'Guardando…', error: 'Sin guardar' }[estado];

  async function alPublicar() {
    setPublicando(true);
    if (await guardarYa()) {
      const enviado = actual.current;
      try {
        const r = await publicar(rev.current);
        if (r.ok) { setEnWeb(enviado); setAviso('Publicado. Ya está en la web.'); } else { setError(r.error); }
      } catch { setError('No hay conexión. Revisa la web antes de intentarlo otra vez.'); }
    }
    setPublicando(false);
    confirmar.current?.close();
  }

  const tono = error || estado === 'error' ? 'mal' : abriendo ? 'activo' : aviso ? 'bien' : estado === 'guardado' ? (cambiadas.length ? 'listo' : 'igual') : 'activo';
  const fecha = ultima && new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'short', timeZone: 'America/Santo_Domingo' }).format(new Date(ultima.publicado));

  const Escena = ESCENAS[zona];
  return (
    <>
      <Cabeza titulo="Contenido" />
      <div className="editor">
        <div className="indice" role="tablist" aria-label="Partes de la web" aria-orientation="vertical">
          {zonas.map((z) => (
            <button key={z} type="button" role="tab" id={`z-${z}`} aria-selected={zona === z} aria-controls="zona" onClick={() => setZona(z)}>
              <span className="nombre">{nombreZona(c, z)}</span>
              {cambiadas.includes(z) && <span className="cambio"><span className="oculto">, con cambios sin publicar</span></span>}
            </button>
          ))}
        </div>
        <section id="zona" className="zona" role="tabpanel" aria-labelledby={`z-${zona}`} key={zona}>
          <header className="zona-cabeza">
            <h2 className="oculto">{nombreZona(c, zona)}</h2>
            <p>{donde(c, zona)} Toca un texto para cambiarlo.</p>
          </header>
          <Escena c={c} cambiar={cambiar} />
          <NombreZona c={c} cambiar={cambiar} zona={zona} />
        </section>
      </div>

      <div className={`cierre ${tono}`}>
        <div className="cierre-in">
          <p className="estado" role="status"><i aria-hidden="true" /><span>{error || (abriendo ? 'Abriendo la vista previa…' : aviso || textoEstado)}{!error && !abriendo && !aviso && estado === 'guardado' && !cambiadas.length && fecha && <small> · publicada el {fecha}{ultima!.automatica ? ', sola' : `, por ${ultima!.autor.split(' ')[0]}`}</small>}</span>
            {cerrado.current && <button type="button" onClick={() => { sucio.current = false; location.reload(); }}>Cargar lo último</button>}
            {estado === 'error' && !cerrado.current && <button type="button" onClick={() => guardarYa()}>Reintentar</button>}
          </p>
          <form ref={vista} method="post" action="/panel/vista">
            <button type="button" className="boton claro" disabled={abriendo} aria-busy={abriendo} aria-label={abriendo ? undefined : 'Ver cómo queda en la web'} onClick={verVista}>{abriendo ? 'Abriendo…' : <><span className="largo">Ver cómo queda</span><span className="corto">Vista previa</span></>}</button>
          </form>
          {admin && <button type="button" className="boton fuerte" disabled={!cambiadas.length || estado === 'error'} onClick={() => confirmar.current?.showModal()}>Publicar</button>}
        </div>
      </div>
      <dialog ref={confirmar} className="dialogo" aria-labelledby="pub-t">
        <h2 id="pub-t">¿Publicar en la web?</h2>
        <p>Cambia: <b>{cambiadas.map((z) => nombreZona(c, z)).join(', ')}</b>. Todos lo verán enseguida, y puedes volver atrás desde Historial.</p>
        <div className="acciones">
          <button type="button" className="boton" disabled={publicando} onClick={() => confirmar.current?.close()}>Todavía no</button>
          <button type="button" className="boton fuerte" disabled={publicando} aria-busy={publicando} onClick={alPublicar}>{publicando ? 'Publicando…' : 'Sí, publicar'}</button>
        </div>
      </dialog>
    </>
  );
}
