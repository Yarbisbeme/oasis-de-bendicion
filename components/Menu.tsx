type Enlace = { texto: string; href: string; actual?: boolean };

export function Menu({ inicio, enlaces, visita }: { inicio: string; enlaces: Enlace[]; visita: string }) {
  return (
    <nav className="over" aria-label="Principal">
      <a className="logo" href={inicio}>
        <img src="/img/w/logo-m.webp" width={190} height={180} alt="Ministerio Oasis de Bendición, inicio" />
      </a>
      <ul>
        {enlaces.map((e) => (
          <li key={e.href}><a href={e.href} aria-current={e.actual ? 'page' : undefined}>{e.texto}</a></li>
        ))}
      </ul>
      <a className="btn main" href={visita}>Visítanos <span className="ar" aria-hidden="true">↗</span></a>
      <button type="button" className="burger" aria-label="Menú" aria-expanded="false" />
    </nav>
  );
}
