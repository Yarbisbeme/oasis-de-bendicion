import type { Textos } from '@/contenido/textos';
import type { Foto } from '@/contenido/tipos';

/** «Actividades» sale solo cuando hay alguna por delante. */
export function Menu({ t, logo, enInicio = false, actividades = false }: { t: Textos; logo: Foto; enInicio?: boolean; actividades?: boolean }) {
  const raiz = enInicio ? '' : '/';
  const enlaces = [
    { texto: t.menuReuniones, href: `${raiz}#reuniones` },
    { texto: t.menuNosotros, href: `${raiz}#nosotros` },
    ...(actividades ? [{ texto: t.menuActividades, href: `${raiz}#actividades` }] : []),
    { texto: t.menuMinisterios, href: `${raiz}#ministerios` },
    { texto: t.menuFe, href: '/fe', actual: !enInicio },
  ];
  return (
    <nav className="over" aria-label="Principal">
      <a className="logo" href={enInicio ? '#inicio' : '/'}>
        <img src={logo.src} width={logo.ancho} height={logo.alto} alt="Ministerio Oasis de Bendición, inicio" />
      </a>
      <ul>
        {enlaces.map((e) => (
          <li key={e.href}><a href={e.href} aria-current={e.actual ? 'page' : undefined}>{e.texto}</a></li>
        ))}
      </ul>
      <a className="btn main" href={`${raiz}#reuniones`}>{t.menuVisita} <span className="ar" aria-hidden="true">↗</span></a>
      <button type="button" className="burger" aria-label="Menú" aria-expanded="false" />
    </nav>
  );
}
