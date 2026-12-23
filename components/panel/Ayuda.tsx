'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type RefObject, type TransitionStartFunction } from 'react';
import { MAX_PEDIDO, type Tarjeta } from '@/contenido/asistente';
import { leido } from '@/contenido/diseno';
import { esVideoIG, MAX_ALT, problemaTexto, type Formato, type MedioIG } from '@/contenido/instagram';
import { escribir } from './escribir';

/** Lo que ya dice la tarjeta. Los textos de un diseño que no se ven en la imagen no cuentan. */
const tarjetaDe = (formato: Formato, medios: MedioIG[]): Tarjeta => ({
  formato: formato === 'reel' ? 'reel' : 'publicacion',
  fotos: medios.flatMap((m) => {
    if (esVideoIG(m)) return [];
    const d = m.diseno && m.diseno.estilo !== 'foto' ? m.diseno : null, fecha = d?.estilo === 'fecha' && d.fecha ? `${d.fecha.numero} ${d.fecha.dia}` : '';
    const escrito = d ? [d.titulo, d.detalle, fecha].map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean).join('. ') : '';
    // al hacer un diseño la descripción se llena con sus textos: no hace falta mandarlos dos veces
    return [{ escrito, seVe: d && m.alt === leido(d, MAX_ALT) ? '' : m.alt }];
  }),
});

type Props = {
  formato: Formato; medios: MedioIG[]; texto: string; setTexto: (t: string) => void; campo: RefObject<HTMLTextAreaElement | null>;
  trabado: boolean; escribiendo: boolean; empezar: TransitionStartFunction;
};

/** Pide el texto al asistente y lo pone en el campo. En las historias no sale, pero sigue montada para no perder lo que se puede deshacer. */
export function Ayuda({ formato, medios, texto, setTexto, campo, trabado, escribiendo, empezar }: Props) {
  const [abierta, setAbierta] = useState(false), [pedido, setPedido] = useState(''), [error, setError] = useState('');
  const [respuesta, setRespuesta] = useState<{ texto: string; cortada: boolean } | null>(null);
  /** Lo que lleva escrito, mientras escribe. */
  const [vivo, setVivo] = useState('');
  // si la persona se va, la IA deja de escribir
  const corte = useRef<AbortController>(null);
  useEffect(() => () => corte.current?.abort(), []);
  // los textos por los que pasó el campo y en cuál está: poner uno nunca borra el anterior
  const [pasos, setPasos] = useState(['']), [paso, setPaso] = useState(0);
  const idPedido = useId(), entrada = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (abierta) entrada.current?.focus(); }, [abierta]);
  if (formato === 'historia') return null;

  const mal = respuesta && problemaTexto(respuesta.texto);
  const pedir = (e?: FormEvent) => {
    e?.preventDefault();
    setError('');
    empezar(async () => {
      corte.current = new AbortController();
      const r = await escribir({ tipo: 'instagram', texto: pedido, tarjeta: tarjetaDe(formato, medios) }, setVivo, corte.current.signal);
      setVivo('');
      if (r.ok) setRespuesta(r); else setError(r.error);
    });
  };
  const poner = () => {
    setPasos([...pasos.slice(0, paso), texto, respuesta!.texto]); setPaso(paso + 1);
    setTexto(respuesta!.texto); setRespuesta(null); setAbierta(false);
    campo.current?.focus();
  };
  const ir = (a: number) => { setPasos(pasos.map((t, i) => (i === paso ? texto : t))); setPaso(a); setTexto(pasos[a]); };

  return (
    <div className="ig-ayuda">
      <div className="acciones">
        <button type="button" className="texto" aria-expanded={abierta} disabled={trabado || escribiendo} onClick={() => setAbierta(!abierta)}>{abierta ? 'Cerrar la ayuda' : 'Ayúdame a escribir'}</button>
        {paso > 0 && <button type="button" className="texto" disabled={trabado} onClick={() => ir(paso - 1)}>Deshacer</button>}
        {paso < pasos.length - 1 && <button type="button" className="texto" disabled={trabado} onClick={() => ir(paso + 1)}>Rehacer</button>}
      </div>
      {abierta && (
        <form onSubmit={pedir}>
          <div className="campo">
            <label htmlFor={idPedido}>{formato === 'reel' ? '¿De qué es el reel?' : '¿De qué es la publicación?'}</label>
            <textarea ref={entrada} id={idPedido} rows={2} maxLength={MAX_PEDIDO} placeholder="Invitación al culto del domingo" value={pedido} onChange={(e) => setPedido(e.target.value)} />
            <small>No escribas datos personales de nadie: el servicio de IA puede guardar lo que recibe.{medios.some((m) => !esVideoIG(m)) && ' También recibe lo que dicen tus diseños y «Qué se ve».'}</small>
          </div>
          {!respuesta && <button className="boton" disabled={trabado || escribiendo || !pedido.trim()} aria-busy={escribiendo}>{escribiendo ? 'Escribiendo…' : 'Escribir'}</button>}
          <p className="error" role="alert">{error}</p>
          <div role="status" aria-busy={escribiendo}>
            {(vivo || respuesta) && (
              <div className="ig-respuesta">
                <p className={escribiendo && !vivo ? 'viejo' : undefined}>{vivo || respuesta?.texto}</p>
                {respuesta && !vivo && <>{mal ? <small className="error">{mal} Pide otra versión.</small> : <small>{respuesta.cortada && 'Salió cortado: complétalo o pide otra versión. '}Revísalo antes de publicar.</small>}
                <div className="acciones">
                  <button type="button" className="boton" disabled={trabado || escribiendo || !!mal} onClick={poner}>{texto.trim() ? 'Cambiar mi texto por este' : 'Usar este texto'}</button>
                  <button type="submit" className="texto" disabled={trabado || escribiendo || !pedido.trim()} aria-busy={escribiendo}>{escribiendo ? 'Escribiendo…' : 'Otra versión'}</button>
                </div></>}
              </div>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
