import type { Textos } from '@/contenido/textos';

export function Menu({ t, enInicio = false }: { t: Textos; enInicio?: boolean }) {
  const raiz = enInicio ? '' : '/';
  const enlaces = [
    { texto: t.menuReuniones, href: `${raiz}#reuniones` },
    { texto: t.menuNosotros, href: `${raiz}#nosotros` },
    { texto: t.menuMinisterios, href: `${raiz}#ministerios` },
    { texto: t.menuFe, href: '/fe', actual: !enInicio },
  ];
  return (
    <nav className="over" aria-label="Principal">
      <a className="logo" href={enInicio ? '#inicio' : '/'}>
        <img src="/img/w/logo-m.webp" width={190} height={180} alt="Ministerio Oasis de Bendición, inicio" />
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
