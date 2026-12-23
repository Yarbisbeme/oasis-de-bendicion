-- Avisos para cada quien: lo que le toca saber, en el panel y, si lo activa, en el teléfono.
-- Los escribe la base en el mismo momento en que pasa cada cosa, como el registro. Desde el panel cada quien solo lee los suyos
-- y los marca como leídos. Al teléfono los manda la web (/automatico/avisos), que la base llama cada minuto si hay alguno esperando.

create table public.notificaciones (
  id bigint generated always as identity primary key,
  para uuid not null references public.perfiles (id) on delete cascade,
  tipo text not null check (tipo in ('aviso', 'publicado', 'quitado', 'ig_aprobar', 'ig_salio', 'ig_programada', 'ig_fallo', 'fb_fallo',
    'permiso', 'reserva_propuesta', 'reserva_aprobada', 'web_sola', 'reserva_vacia', 'actividad', 'prueba')),
  -- lo que cada quien elige si suena en el teléfono: publicar · trabajo · fallo · recordatorio · web
  grupo text not null check (grupo in ('publicar', 'trabajo', 'fallo', 'recordatorio', 'web', 'prueba')),
  titulo text not null check (char_length(titulo) between 1 and 160),
  texto text not null default '' check (char_length(texto) <= 400),
  enlace text not null default '/panel' check (enlace ~ '^(/|https://)' and char_length(enlace) < 500),
  -- lo mismo para la misma persona, mientras no lo lea, es uno solo: avisar otra vez lo actualiza
  clave text not null default '',
  creado timestamptz not null default now(),
  leido timestamptz,
  -- desde cuándo puede sonar en el teléfono (después del silencio de la noche). null: no suena
  al_telefono timestamptz,
  enviado timestamptz
);
create unique index notificaciones_sin_leer on public.notificaciones (para, tipo, clave) where leido is null;
create index notificaciones_por_persona on public.notificaciones (para, id desc);
create index notificaciones_por_enviar on public.notificaciones (al_telefono) where enviado is null and leido is null and al_telefono is not null;

-- Qué suena en el teléfono y el silencio de la noche, en horas de Santo Domingo. Sin fila, lo de siempre.
create table public.ajustes_avisos (
  quien uuid primary key references public.perfiles (id) on delete cascade,
  telefono jsonb not null default '{}' check (jsonb_typeof(telefono) = 'object' and pg_column_size(telefono) < 500),
  silencio_desde smallint not null default 22 check (silencio_desde between 0 and 23),
  silencio_hasta smallint not null default 7 check (silencio_hasta between 0 and 23)
);

-- Los teléfonos y computadoras donde cada quien activó los avisos. Las guarda el servidor después de comprobar quién es.
create table public.aparatos (
  id bigint generated always as identity primary key,
  quien uuid not null references public.perfiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) < 1000),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 10 and 100),
  nombre text not null check (char_length(nombre) between 1 and 60),
  creado timestamptz not null default now(),
  usado timestamptz
);
create index aparatos_por_persona on public.aparatos (quien);

alter table public.notificaciones enable row level security;
alter table public.ajustes_avisos enable row level security;
alter table public.aparatos enable row level security;
revoke all on public.notificaciones, public.ajustes_avisos, public.aparatos from anon, authenticated;
grant select on public.notificaciones, public.ajustes_avisos, public.aparatos to authenticated;
grant update (leido) on public.notificaciones to authenticated;
grant insert, update (quien, telefono, silencio_desde, silencio_hasta) on public.ajustes_avisos to authenticated;
grant delete on public.aparatos to authenticated;
grant all on public.notificaciones, public.ajustes_avisos, public.aparatos to service_role;

create policy "cada quien ve los suyos" on public.notificaciones for select to authenticated
  using ((select privado.es_equipo()) and para = (select auth.uid()));
create policy "cada quien marca los suyos" on public.notificaciones for update to authenticated
  using ((select privado.es_equipo()) and para = (select auth.uid())) with check (para = (select auth.uid()));
create policy "cada quien ve sus ajustes" on public.ajustes_avisos for select to authenticated
  using ((select privado.es_equipo()) and quien = (select auth.uid()));
create policy "cada quien crea sus ajustes" on public.ajustes_avisos for insert to authenticated
  with check ((select privado.es_equipo()) and quien = (select auth.uid()));
create policy "cada quien cambia sus ajustes" on public.ajustes_avisos for update to authenticated
  using ((select privado.es_equipo()) and quien = (select auth.uid())) with check (quien = (select auth.uid()));
create policy "cada quien ve sus aparatos" on public.aparatos for select to authenticated
  using ((select privado.es_equipo()) and quien = (select auth.uid()));
create policy "cada quien quita sus aparatos" on public.aparatos for delete to authenticated
  using ((select privado.es_equipo()) and quien = (select auth.uid()));

/* ---------- escribir un aviso ---------- */

-- Cuándo puede sonar. null: no tiene dónde, o no quiere que suene eso.
create function privado.cuando_suena(p_para uuid, p_grupo text) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare
  a public.ajustes_avisos;
  local timestamp := now() at time zone 'America/Santo_Domingo';
  h integer := extract(hour from local);
  desde integer; hasta integer; callado boolean; fin timestamp;
begin
  if not exists (select 1 from public.aparatos where quien = p_para) then return null; end if;
  if p_grupo = 'prueba' then return now(); end if;
  select * into a from public.ajustes_avisos where quien = p_para;
  -- sin elegir, todo suena menos la Reserva y la web sola
  if not coalesce((a.telefono ->> p_grupo)::boolean, p_grupo <> 'web') then return null; end if;
  desde := coalesce(a.silencio_desde, 22); hasta := coalesce(a.silencio_hasta, 7);
  callado := case when desde = hasta then false when desde < hasta then h >= desde and h < hasta else h >= desde or h < hasta end;
  if not callado then return now(); end if;
  fin := date_trunc('day', local) + make_interval(hours => hasta);
  if fin <= local then fin := fin + interval '1 day'; end if;
  return fin at time zone 'America/Santo_Domingo';
end $$;

-- sonar false: solo pone al día el que la persona todavía no leyó, sin que suene otra vez. Si ya lo leyó, no hace nada.
create function privado.notificar(p_para uuid, p_tipo text, p_grupo text, p_titulo text, p_texto text, p_enlace text, p_clave text default '', p_sonar boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_para is null then return; end if;
  if not p_sonar then
    update public.notificaciones set titulo = left(p_titulo, 160), texto = left(coalesce(p_texto, ''), 400), enlace = p_enlace
     where para = p_para and tipo = p_tipo and clave = p_clave and leido is null;
    return;
  end if;
  -- nadie recibe aviso de lo que hizo
  if p_para = auth.uid() and p_tipo <> 'prueba' then return; end if;
  if not exists (select 1 from public.perfiles where id = p_para and activo) then return; end if;
  insert into public.notificaciones (para, tipo, grupo, titulo, texto, enlace, clave, al_telefono)
  values (p_para, p_tipo, p_grupo, left(p_titulo, 160), left(coalesce(p_texto, ''), 400), p_enlace, p_clave, privado.cuando_suena(p_para, p_grupo))
  on conflict (para, tipo, clave) where leido is null do update
    set titulo = excluded.titulo, texto = excluded.texto, enlace = excluded.enlace, creado = now(), al_telefono = excluded.al_telefono, enviado = null;
end $$;

create function privado.a_admins(p_tipo text, p_grupo text, p_titulo text, p_texto text, p_enlace text, p_clave text default '', p_sonar boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
declare d uuid;
begin
  for d in select id from public.perfiles where activo and rol = 'admin' loop
    perform privado.notificar(d, p_tipo, p_grupo, p_titulo, p_texto, p_enlace, p_clave, p_sonar);
  end loop;
end $$;

-- Ya no hace falta: alguien lo atendió.
create function privado.resolver(p_tipo text, p_clave text default '') returns void
language sql security definer set search_path = '' as $$
  update public.notificaciones set leido = now() where tipo = p_tipo and clave = p_clave and leido is null;
$$;

create function privado.nombre_de(p_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select nombre from public.perfiles where id = p_id;
$$;

-- «sábado 10 de enero a las 9:00 a. m.», en Santo Domingo
create function privado.fecha_es(p_cuando timestamptz) returns text
language sql immutable set search_path = '' as $$
  select (array['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'])[extract(dow from l)::int + 1] || ' '
      || extract(day from l)::int || ' de '
      || (array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'])[extract(month from l)::int]
      || ' a las ' || to_char(l, 'FMHH12:MI') || case when extract(hour from l) < 12 then ' a. m.' else ' p. m.' end
  from (select p_cuando at time zone 'America/Santo_Domingo' as l) x;
$$;

-- Lo primero de un texto, en una línea.
create function privado.resumen(p_texto text, p_largo integer default 90) returns text
language sql immutable set search_path = '' as $$
  select case when char_length(t) > p_largo then rtrim(left(t, p_largo - 1)) || '…' else t end
  from (select btrim(regexp_replace(coalesce(p_texto, ''), '\s+', ' ', 'g')) as t) x;
$$;

/* ---------- cambios de la web ---------- */

-- Un solo aviso para cada administrador con todos los que esperan.
create function privado.repasar_avisos(p_sonar boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare n integer; nombres text; partes text;
begin
  select count(*), string_agg(p.nombre, ', ' order by a.creado), min(a.partes)
    into n, nombres, partes
    from public.avisos a join public.perfiles p on p.id = a.quien where a.atendido is null;
  if n = 0 then perform privado.resolver('aviso'); return; end if;
  perform privado.a_admins('aviso', 'publicar',
    case when n = 1 then nombres || ' terminó unos cambios y espera que los publiques' else n || ' personas esperan que publiques' end,
    case when n = 1 then partes else regexp_replace(nombres, ', ([^,]*)$', ' y \1') || ' terminaron cambios en la web.' end,
    '/panel', '', p_sonar);
end $$;

create function privado.al_avisar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare quien_fue text := coalesce(privado.nombre_de(auth.uid()), 'Un administrador');
begin
  if tg_op = 'INSERT' or (new.atendido is null and new.creado is distinct from old.creado) then
    perform privado.repasar_avisos(true);
  elsif old.atendido is null and new.atendido is not null then
    if new.publicado then
      perform privado.notificar(new.quien, 'publicado', 'trabajo', quien_fue || ' publicó tus cambios. Ya están en la web', new.partes, '/');
    else
      perform privado.notificar(new.quien, 'quitado', 'trabajo', quien_fue || ' quitó tu aviso sin publicar',
        'Habla con ' || case when quien_fue = 'Un administrador' then 'un administrador' else quien_fue end || ' antes de avisar otra vez.', '/panel');
    end if;
    perform privado.repasar_avisos(false);
  end if;
  return null;
end $$;
create trigger notificar after insert or update on public.avisos for each row execute function privado.al_avisar();

/* ---------- instagram ---------- */

create function privado.al_instagram() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  clave text;
  resumen text;
  autor_admin boolean;
  d uuid;
begin
  if tg_op = 'DELETE' then
    clave := old.id::text;
    perform privado.resolver('ig_aprobar', clave); perform privado.resolver('ig_fallo', clave); perform privado.resolver('fb_fallo', clave);
    return null;
  end if;
  clave := new.id::text;
  resumen := coalesce(nullif(privado.resumen(new.texto), ''), 'Sin texto');
  autor_admin := exists (select 1 from public.perfiles where id = new.creado_por and rol = 'admin');

  -- un editor la manda o la cambia: un administrador tiene que verla
  if auth.uid() is not null and not privado.es_admin() and new.estado = 'pendiente' and (tg_op = 'INSERT' or new.revision <> old.revision) then
    perform privado.a_admins('ig_aprobar', 'publicar', coalesce(privado.nombre_de(auth.uid()), 'Alguien del equipo') || ' envió una publicación de Instagram para que la apruebes',
      resumen, '/panel/instagram', clave);
  end if;
  if tg_op = 'INSERT' then return null; end if;

  if new.estado = 'publicada' and old.estado <> 'publicada' then
    perform privado.resolver('ig_aprobar', clave); perform privado.resolver('ig_fallo', clave);
    -- quien la preparó, si no la estaba mirando: un editor, o un administrador que la dejó programada
    if not autor_admin or old.programada is not null then
      perform privado.notificar(new.creado_por, 'ig_salio', 'trabajo', 'Tu publicación salió en Instagram', resumen, coalesce(new.enlace, '/panel/instagram'), clave);
    end if;
  end if;

  if new.estado = 'pendiente' and new.programada is not null and new.programada is distinct from old.programada then
    perform privado.resolver('ig_aprobar', clave);
    if not autor_admin then
      perform privado.notificar(new.creado_por, 'ig_programada', 'trabajo', 'Tu publicación sale el ' || privado.fecha_es(new.programada), resumen, '/panel/instagram', clave);
    end if;
  end if;

  -- la que tenía hora y no salió. Un intento pasajero conserva la hora y no cuenta
  if new.estado = 'pendiente' and old.programada is not null and new.programada is null and new.fallo is not null then
    for d in select id from public.perfiles where activo and (rol = 'admin' or id = new.creado_por) loop
      perform privado.notificar(d, 'ig_fallo', 'fallo', '«' || privado.resumen(new.texto, 40) || '» no salió', new.fallo, '/panel/instagram', clave);
    end loop;
  end if;

  if new.facebook is distinct from old.facebook then
    if new.facebook = 'fallo' then
      perform privado.a_admins('fb_fallo', 'fallo', '«' || privado.resumen(new.texto, 40) || '» salió en Instagram, pero no en Facebook',
        coalesce(new.facebook_fallo, ''), '/panel/instagram', clave);
    elsif new.facebook is null or new.facebook = 'publicada' then
      perform privado.resolver('fb_fallo', clave);
    end if;
  end if;
  return null;
end $$;
create trigger notificar after insert or update or delete on public.instagram for each row execute function privado.al_instagram();

/* ---------- reserva ---------- */

create function privado.al_reservar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cosa text;
begin
  if tg_op = 'DELETE' then perform privado.resolver('reserva_propuesta', old.id::text); return null; end if;
  cosa := case when new.tipo = 'foto' then 'una foto' else 'una frase' end;
  if tg_op = 'INSERT' and not new.aprobado then
    perform privado.a_admins('reserva_propuesta', 'web', coalesce(privado.nombre_de(new.creado_por), 'Alguien del equipo') || ' propuso ' || cosa || ' para la Reserva',
      case when new.tipo = 'frase' then privado.resumen(new.datos ->> 'texto') else '' end, '/panel/reserva', new.id::text);
  elsif tg_op = 'UPDATE' and new.aprobado and not old.aprobado then
    perform privado.resolver('reserva_propuesta', new.id::text);
    perform privado.notificar(new.creado_por, 'reserva_aprobada', 'web', coalesce(privado.nombre_de(auth.uid()), 'Un administrador') || ' aprobó tu ' || substr(cosa, 5) || ' para la Reserva',
      '', '/panel/reserva', new.id::text);
  end if;
  return null;
end $$;
create trigger notificar after insert or update or delete on public.reserva for each row execute function privado.al_reservar();

revoke all on function privado.cuando_suena(uuid, text), privado.notificar(uuid, text, text, text, text, text, text, boolean),
  privado.a_admins(text, text, text, text, text, text, boolean), privado.resolver(text, text), privado.nombre_de(uuid),
  privado.fecha_es(timestamptz), privado.resumen(text, integer), privado.repasar_avisos(boolean),
  privado.al_avisar(), privado.al_instagram(), privado.al_reservar() from public, anon, authenticated;

/* ---------- lo que revisa la tarea de cada mañana ---------- */

-- Solo el servidor. para: 'admins' o 'equipo'. una_vez: si a alguien ya le llegó alguna vez, no se repite.
create function public.notificar_equipo(p_para text, p_tipo text, p_grupo text, p_titulo text, p_texto text, p_enlace text, p_clave text, p_una_vez boolean default false)
returns integer language plpgsql security definer set search_path = '' as $$
declare d uuid; n integer := 0;
begin
  for d in select id from public.perfiles where activo and (p_para = 'equipo' or rol = 'admin') loop
    if p_una_vez and exists (select 1 from public.notificaciones where para = d and tipo = p_tipo and clave = p_clave) then continue; end if;
    perform privado.notificar(d, p_tipo, p_grupo, p_titulo, p_texto, p_enlace, p_clave);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Solo el servidor: la que se manda para probar el teléfono.
create function public.notificar_prueba(p_para uuid) returns void
language sql security definer set search_path = '' as $$
  select privado.notificar(p_para, 'prueba', 'prueba', 'Así te llegan los avisos', 'Si ves esto, este aparato está listo.', '/panel/que-me-llega', gen_random_uuid()::text);
$$;

/* ---------- al teléfono ---------- */

-- Los toma una sola vez: si dos pedidos llegan juntos, cada aviso sale una vez. sin_leer va en el número del icono.
create function public.tomar_envios() returns table (id bigint, para uuid, tipo text, titulo text, texto text, enlace text, clave text, sin_leer integer)
language sql security definer set search_path = '' as $$
  with t as (
    update public.notificaciones n set enviado = now()
     where n.id in (
       select x.id from public.notificaciones x join public.perfiles p on p.id = x.para and p.activo
        where x.enviado is null and x.leido is null and x.al_telefono <= now() and x.al_telefono > now() - interval '1 day'
        order by x.id limit 100 for update of x skip locked)
    returning n.id, n.para, n.tipo, n.titulo, n.texto, n.enlace, n.clave
  )
  select t.id, t.para, t.tipo, t.titulo, t.texto, t.enlace, t.clave,
         (select count(*)::integer from public.notificaciones y where y.para = t.para and y.leido is null)
    from t;
$$;

revoke all on function public.notificar_equipo(text, text, text, text, text, text, text, boolean), public.notificar_prueba(uuid), public.tomar_envios() from public, anon, authenticated;
grant execute on function public.notificar_equipo(text, text, text, text, text, text, text, boolean), public.notificar_prueba(uuid), public.tomar_envios() to service_role;

-- El mismo reloj de Instagram: si hay algo que mandar, llama a la web. La dirección la pone la web (privado.reloj).
create function privado.reloj_avisos() returns void
language plpgsql set search_path = '' as $$
declare a_donde text := (select regexp_replace(direccion, '/automatico/instagram$', '/automatico/avisos') from privado.reloj);
begin
  if a_donde is not null and exists (
    select 1 from public.notificaciones where enviado is null and leido is null and al_telefono <= now() and al_telefono > now() - interval '1 day'
  ) then
    perform net.http_get(url := a_donde, timeout_milliseconds := 15000);
  end if;
end $$;
revoke all on function privado.reloj_avisos() from public, anon, authenticated;

select cron.schedule('avisos', '* * * * *', 'select privado.reloj_avisos()');
-- se guardan dos meses
select cron.schedule('limpiar-avisos', '35 7 * * *', $$delete from public.notificaciones where creado < now() - interval '60 days'$$);
