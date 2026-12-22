/** Iconos de línea del panel. Siempre acompañan a un texto, así que no se anuncian. */
const TRAZOS = {
  contenido: 'M4 5h16v14H4zM4 9h16M9 9v10',
  historial: 'M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4',
  metricas: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  equipo: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14a6.5 6.5 0 0 1 3 6',
  web: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  clave: 'M15 9.5a4.5 4.5 0 1 1-1.3-3.2L21 13.5V17h-3v-2h-2v-2h-1.7',
  salir: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10',
  ojo: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  mas: 'M12 5v14M5 12h14',
  foto: 'M4 6h16v12H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15.5 9.5h.01',
  bien: 'M5 12.5l4.5 4.5L19 7.5',
  flecha: 'M7 17L17 7M8 7h9v9',
  derecha: 'M5 12h14M13 6l6 6-6 6',
  atras: 'M15 18l-6-6 6-6',
  descarga: 'M12 4v11M7 10l5 5 5-5M5 20h14',
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ nombre }: { nombre: NombreIcono }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
