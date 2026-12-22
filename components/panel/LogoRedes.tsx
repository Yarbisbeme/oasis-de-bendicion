'use client';

import { useId, useRef, useState } from 'react';
import { MAX_REDES, nombreRed, NOMBRES_REDES } from '@/contenido/redes';
import { TEXTOS, textosDe } from '@/contenido/textos';
import { Campo } from './Campo';
import { subirLogo } from './subir';
import { ponTexto, type Parte } from './Vivo';

export function Logo({ c, cambiar }: Parte) {
  const entrada = useRef<HTMLInputElement>(null);
  const [avance, setAvance] = useState<number | null>(null), [error, setError] = useState('');
  async function elegir(archivo?: File) {
    if (!archivo) return;
    setError(''); setAvance(0);
    try { const logo = await subirLogo(archivo, setAvance); cambiar((x) => { x.logo = logo; }); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo subir.'); }
    setAvance(null);
  }
  return (
    <div className="grupo">
      <div>
        <h3>Logo</h3>
        <p className="nota">Sale en el menú, en blanco, y en el pie, a color. Mejor un PNG con el fondo transparente.</p>
      </div>
      <div className="acciones">
        <button type="button" className="boton" disabled={avance !== null} onClick={() => entrada.current?.click()}>{avance === null ? 'Cambiar logo' : `Subiendo ${Math.round(avance * 100)} %`}</button>
        {c.logo && avance === null && <button type="button" className="texto" onClick={() => cambiar((x) => { delete x.logo; })}>Volver al logo de siempre</button>}
      </div>
      <input ref={entrada} type="file" hidden accept="image/*" aria-label="Logo" onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = ''; }} />
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

export function Redes({ c, cambiar }: Parte) {
  const id = useId(), [url, setUrl] = useState(''), [error, setError] = useState('');
  const redes = c.redes ?? [], { nombre, max, ayuda } = TEXTOS.instagram;
  const agregar = () => {
    // muchas veces se copia sin el https://
    const limpia = url.trim().replace(/^http:\/\//i, 'https://'), entera = /^https:\/\//i.test(limpia) ? limpia : `https://${limpia}`;
    if (!nombreRed(entera)) return setError(`Copia la dirección completa de tu página. Se puede de ${NOMBRES_REDES.slice(0, -1).join(', ')} y ${NOMBRES_REDES.at(-1)}.`);
    if (redes.includes(entera) || entera === textosDe(c).instagram) return setError('Esa ya está puesta.');
    cambiar((x) => { x.redes = [...(x.redes ?? []), entera]; });
    setUrl(''); setError('');
  };
  return (
    <div className="grupo">
      <h3>Redes sociales</h3>
      <Campo texto={nombre} ayuda={ayuda} max={max} valor={textosDe(c).instagram} cambiar={(v) => cambiar((x) => ponTexto(x, 'instagram', v))} />
      {redes.length > 0 && (
        <ul className="redes-lista">
          {redes.map((u) => (
            <li key={u}>
              <b>{nombreRed(u)}</b><span>{u.replace(/^https:\/\/(www\.)?/, '')}</span>
              <button type="button" className="texto peligro" aria-label={`Quitar ${nombreRed(u)}`} onClick={() => cambiar((x) => { x.redes = x.redes!.filter((y) => y !== u); if (!x.redes.length) delete x.redes; })}>Quitar</button>
            </li>
          ))}
        </ul>
      )}
      {redes.length < MAX_REDES ? (
        <form className="red-nueva" onSubmit={(e) => { e.preventDefault(); agregar(); }}>
          <div className="campo"><label htmlFor={id}>Agregar otra red</label>
            <input id={id} inputMode="url" autoCapitalize="none" autoComplete="off" maxLength={200} value={url} placeholder="Pega aquí la dirección" onChange={(e) => { setUrl(e.target.value); setError(''); }} />
          </div>
          <button type="submit" className="boton" disabled={!url.trim()}>Agregar</button>
          {error ? <p className="error" role="alert">{error}</p> : <small>Facebook, YouTube, WhatsApp, TikTok… El nombre sale solo.</small>}
        </form>
      ) : <p className="nota">Caben {MAX_REDES} redes. Quita una para agregar otra.</p>}
    </div>
  );
}
