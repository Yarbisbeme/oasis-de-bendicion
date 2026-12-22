'use client';

import { strToU8, Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import { useState } from 'react';
import { Icono } from './Iconos';

type Datos = { creada: string; medios: string; archivos: { nombre: string; peso: number }[] };

const LEEME = `Copia de seguridad de la web de Oasis de Bendición II

copia.json   Textos, horarios, ministerios, las últimas publicaciones y las visitas.
medios/      Fotos y videos subidos desde el panel.

Las fotos originales de la web están en el código, no aquí. Tampoco están las cuentas del equipo ni las claves.
Para restaurarla en una base nueva, sigue "Copia de seguridad" en el README del proyecto.
`;

/** Arma el archivo en el navegador, para no pasar las fotos y los videos por el servidor de la web. */
async function armar(avance: (parte: number) => void) {
  const r = await fetch('/panel/copia', { cache: 'no-store' });
  const datos: Datos & { error?: string } = await r.json().catch(() => ({ error: 'Tu sesión terminó. Vuelve a entrar.' }));
  if (!r.ok || datos.error) throw new Error(datos.error ?? 'No se pudo preparar la copia.');

  const partes: BlobPart[] = [];
  let falla: Error | null = null;
  const zip = new Zip((error, trozo) => { if (error) falla = error; else partes.push(new Blob([trozo as Uint8Array<ArrayBuffer>])); });
  const texto = (nombre: string, contenido: string) => { const a = new ZipDeflate(nombre); zip.add(a); a.push(strToU8(contenido), true); };
  texto('LEEME.txt', LEEME);
  texto('copia.json', JSON.stringify(datos, null, 1));

  const total = datos.archivos.reduce((s, a) => s + a.peso, 0) || 1;
  let hecho = 0;
  for (const a of datos.archivos) {
    const f = await fetch(datos.medios + a.nombre).catch(() => null);
    const bytes = f?.ok ? new Uint8Array(await f.arrayBuffer()) : null;
    // una copia incompleta es peor que ninguna: da una seguridad que no existe
    if (!bytes || bytes.length !== a.peso) throw new Error('No se pudo descargar una de las fotos o videos. La copia no se guardó; inténtalo otra vez.');
    const e = new ZipPassThrough(`medios/${a.nombre}`);
    zip.add(e);
    e.push(bytes, true);
    avance((hecho += a.peso) / total);
  }
  zip.end();
  if (falla) throw falla;
  return { blob: new Blob(partes, { type: 'application/zip' }), nombre: `oasis-copia-${datos.creada.slice(0, 10)}.zip`, cuantos: datos.archivos.length };
}

export function Copia() {
  const [parte, setParte] = useState<number | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; mal?: boolean } | null>(null);
  const descargar = async () => {
    setAviso(null);
    setParte(0);
    try {
      const { blob, nombre, cuantos } = await armar(setParte);
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url;
      a.download = nombre;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      const peso = blob.size < 1e6 ? 'menos de 1 MB' : `${Math.round(blob.size / 1e6)} MB`;
      setAviso({ texto: `Copia lista: ${cuantos} ${cuantos === 1 ? 'archivo' : 'archivos'}, ${peso}. Guárdala fuera de este aparato, por ejemplo en Google Drive.` });
    } catch (e) {
      setAviso({ texto: e instanceof Error ? e.message : 'No se pudo preparar la copia.', mal: true });
    }
    setParte(null);
  };
  return (
    <section className="copia caja-oscura">
      <div>
        <h2>Copia de seguridad</h2>
        <p className="ayuda">Descarga en un solo archivo los textos, los horarios, las visitas y todo lo que se ha subido desde el panel. Conviene hacerlo una vez al mes.</p>
      </div>
      <div className="copia-accion">
        <button className="boton claro" onClick={descargar} disabled={parte !== null}>
          <Icono nombre="descarga" />{parte === null ? 'Descargar copia' : `Preparando, ${Math.round(parte * 100)}%`}
        </button>
        {parte !== null && <span className="barrita" aria-hidden="true"><i style={{ width: `${parte * 100}%` }} /></span>}
        <p role="status" className={aviso?.mal ? 'error' : 'ayuda'}>{aviso?.texto}</p>
      </div>
    </section>
  );
}
