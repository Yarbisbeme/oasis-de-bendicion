'use client';

import { useId, useRef, useState } from 'react';
import { MAX_LOGOS, MAX_NOMBRE_LOGO } from '@/contenido/logo';
import { MAX_REDES, nombreRed, NOMBRES_REDES } from '@/contenido/redes';
import { TEXTOS, textosDe } from '@/contenido/textos';
import type { Foto, LogoExtra } from '@/contenido/tipos';
import { Campo } from './Campo';
import { subirLogo } from './subir';
import { ponTexto, type Parte } from './Vivo';

export function Logo({ c, cambiar }: Parte) {
  const entrada = useRef<HTMLInputElement>(null), otra = useRef<HTMLInputElement>(null);
  const [avance, setAvance] = useState<number | null>(null), [error, setError] = useState(''), [cual, setCual] = useState<'logo' | 'otra'>('logo');
  const subiendo = (de: 'logo' | 'otra') => avance !== null && cual === de;
  const va = `Subiendo ${Math.round((avance ?? 0) * 100)} %`;
  const versiones = c.logos ?? [];
  async function subir(archivo: File | undefined, listo: (logo: Foto, nombre: string) => void) {
    if (!archivo) return;
    setError(''); setAvance(0);
    try { listo(await subirLogo(archivo, setAvance), archivo.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, MAX_NOMBRE_LOGO) || 'Otra versión'); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo subir.'); }
    setAvance(null);
  }
  const version = (id: string, f: (v: LogoExtra, todas: LogoExtra[]) => void) => cambiar((x) => { const v = x.logos?.find((l) => l.id === id); if (v) f(v, x.logos!); });
  return (
    <div className="grupo">
      <div>
        <h3>Logo</h3>
        <p className="nota">Sale en el menú, en blanco, y en el pie, a color. También se usa en los diseños de Instagram. Mejor un PNG grande con el fondo transparente.</p>
      </div>
      <div className="acciones">
        <button type="button" className="boton" disabled={avance !== null} aria-busy={subiendo('logo')} onClick={() => { setCual('logo'); entrada.current?.click(); }}>{subiendo('logo') ? va : 'Cambiar logo'}</button>
        {c.logo && avance === null && <button type="button" className="texto" onClick={() => cambiar((x) => { delete x.logo; })}>Volver al logo de siempre</button>}
      </div>
      <div>
        <h4>Otras versiones</h4>
        <p className="nota">El de la iglesia, con y sin «Ministerio», la O y MIOB ya vienen incluidos en los diseños, a color, en blanco y en negro. Aquí puedes agregar otros: no cambian la web.</p>
      </div>
      {versiones.length > 0 && (
        <ul className="logos-lista">
          {versiones.map((v) => (
            <li key={v.id}>
              <span className={v.oscuro ? 'noche' : undefined}><img src={v.foto.src} alt="" /></span>
              <div>
                <input id={`logo-nombre-${v.id}`} aria-label="Nombre de la versión" maxLength={MAX_NOMBRE_LOGO} value={v.nombre} onChange={(e) => { const n = e.target.value; version(v.id, (x) => { x.nombre = n; }); }} />
                <label><input id={`logo-oscuro-${v.id}`} type="checkbox" checked={!!v.oscuro} onChange={(e) => { const si = e.target.checked; version(v.id, (x, todas) => { todas.forEach((l) => { delete l.oscuro; }); if (si) x.oscuro = true; }); }} />Para fondos oscuros</label>
                <div className="acciones chicas">
                  <button type="button" onClick={() => cambiar((x) => { const l = x.logos?.find((y) => y.id === v.id); if (!l) return; const antes = x.logo; x.logo = l.foto; if (antes) l.foto = antes; else { x.logos = x.logos!.filter((y) => y !== l); if (!x.logos.length) delete x.logos; } })}>Usar en la web</button>
                  <button type="button" onClick={() => cambiar((x) => { x.logos = x.logos!.filter((y) => y.id !== v.id); if (!x.logos.length) delete x.logos; })}>Quitar</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {versiones.length < MAX_LOGOS && <div className="acciones"><button type="button" id="logo-version" className="boton" disabled={avance !== null} aria-busy={subiendo('otra')} onClick={() => { setCual('otra'); otra.current?.click(); }}>{subiendo('otra') ? va : 'Agregar una versión'}</button></div>}
      <input ref={entrada} type="file" hidden accept="image/*" aria-label="Logo" onChange={(e) => { subir(e.target.files?.[0], (logo) => cambiar((x) => { x.logo = logo; })); e.target.value = ''; }} />
      <input ref={otra} type="file" hidden accept="image/*" aria-label="Otra versión del logo" onChange={(e) => { subir(e.target.files?.[0], (foto, nombre) => cambiar((x) => { x.logos = [...(x.logos ?? []), { id: Date.now().toString(36), nombre, foto }]; })); e.target.value = ''; }} />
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
