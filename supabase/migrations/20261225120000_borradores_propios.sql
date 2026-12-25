-- Borradores de cada quien: lo que alguien cambia en Contenido se guarda solo para esa persona hasta que avisa a los demás.
-- Avisar junta sus cambios con el borrador del equipo, lo anota en el registro y le llega un aviso al resto del equipo.
-- Publicar también se anota y le llega a todo el equipo. Los Diseños entran al registro.

/* ---------- lo de cada quien ---------- */

create table public.mis_cambios (
  quien uuid primary key references public.perfiles (id) on delete cascade,
  -- campo (muro, textos.calle) → lo que puso la persona. null: lo quitó
  cambios jsonb not null default '{}' check (jsonb_typeof(cambios) = 'object' and pg_column_size(cambios) < 300000),
  -- campo → lo que decía el borrador del equipo cuando empezó a cambiarlo: así se sabe si otra persona lo cambió después
  bases jsonb not null default '{}' check (jsonb_typeof(bases) = 'object' and pg_column_size(bases) < 300000),
  actualizado timestamptz not null default now()
);

alter table public.mis_cambios enable row level security;
revoke all on public.mis_cambios from anon, authenticated;
grant select on public.mis_cambios to authenticated;
grant all on public.mis_cambios to service_role;
create policy "cada quien ve los suyos" on public.mis_cambios for select to authenticated
  using ((select privado.es_equipo()) and quien = (select auth.uid()));

-- Sin cambios, no queda nada guardado.
create function public.guardar_mis_cambios(p_cambios jsonb, p_bases jsonb) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare hecho timestamptz := now();
begin
  if not privado.es_equipo() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if jsonb_typeof(p_cambios) is distinct from 'object' or jsonb_typeof(p_bases) is distinct from 'object' then
    raise exception 'mal_formado' using errcode = '22023';
  end if;
  if p_cambios = '{}'::jsonb then
    delete from public.mis_cambios where quien = auth.uid();
    return hecho;
  end if;
  insert into public.mis_cambios (quien, cambios, bases, actualizado) values (auth.uid(), p_cambios, p_bases, hecho)
  on conflict (quien) do update set cambios = excluded.cambios, bases = excluded.bases, actualizado = excluded.actualizado;
  return hecho;
end $$;

/* ---------- el registro ---------- */

alter table public.registro add column nota text check (nota is null or char_length(nota) <= 300);
alter table public.registro drop constraint registro_area_check;
alter table public.registro add constraint registro_area_check check (area in ('contenido', 'instagram', 'reserva', 'asistente', 'equipo', 'disenos'));

create or replace function privado.anotar_nota(p_area text, p_campo text, p_antes jsonb, p_despues jsonb, p_nota text) returns void
language sql security definer set search_path = '' as $$
  insert into public.registro (quien, nombre, area, campo, antes, despues, nota)
  select id, nombre, p_area, p_campo, p_antes, p_despues, nullif(btrim(p_nota), '') from public.perfiles where id = auth.uid();
$$;

-- Lo que cambió entre dos contenidos, campo por campo, de una sola vez: cada aviso es un momento del registro.
create function privado.anotar_aviso(p_antes jsonb, p_despues jsonb, p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare k text; n integer := 0; ta jsonb := coalesce(p_antes -> 'textos', '{}'); td jsonb := coalesce(p_despues -> 'textos', '{}');
begin
  for k in select jsonb_object_keys(p_antes || p_despues) loop
    if k <> 'textos' and (p_antes -> k) is distinct from (p_despues -> k) then
      perform privado.anotar_nota('contenido', k, p_antes -> k, p_despues -> k, p_nota); n := n + 1;
    end if;
  end loop;
  for k in select jsonb_object_keys(ta || td) loop
    if (ta -> k) is distinct from (td -> k) then
      perform privado.anotar_nota('contenido', 'textos.' || k, ta -> k, td -> k, p_nota); n := n + 1;
    end if;
  end loop;
  return n;
end $$;

/* ---------- avisar a los demás ---------- */

alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in ('aviso', 'publicado', 'quitado', 'ig_aprobar', 'ig_salio', 'ig_programada', 'ig_fallo', 'fb_fallo',
  'permiso', 'reserva_propuesta', 'reserva_aprobada', 'web_sola', 'reserva_vacia', 'actividad', 'prueba', 'compartido'));

-- p_contenido: el borrador del equipo con los cambios de esta persona ya juntos (lo arma el servidor de la web).
-- Si otra persona avisó en medio, la revisión no coincide y se vuelve a juntar.
create function public.compartir(p_contenido jsonb, p_revision integer, p_partes text, p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare b public.borrador; antes jsonb; n integer; yo public.perfiles; d uuid; nueva integer;
begin
  if not privado.es_equipo() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if jsonb_typeof(p_contenido) is distinct from 'object' then raise exception 'mal_formado' using errcode = '22023'; end if;
  select * into yo from public.perfiles where id = auth.uid();
  select * into b from public.borrador where id = 1 for update;
  if b.revision is distinct from p_revision then raise exception 'conflicto' using errcode = 'P0001'; end if;
  antes := coalesce(b.contenido, (select contenido from public.versiones order by id desc limit 1), '{}'::jsonb);
  delete from public.mis_cambios where quien = auth.uid();
  if antes = p_contenido then return b.revision; end if;

  update public.borrador set contenido = p_contenido, revision = revision + 1, actualizado = now(), actualizado_por = auth.uid() where id = 1
  returning revision into nueva;
  n := privado.anotar_aviso(antes, p_contenido, p_nota);
  if n = 0 then return nueva; end if;

  p_partes := left(coalesce(nullif(btrim(p_partes), ''), 'la web'), 400);
  -- un editor espera a que un administrador publique, como con «Avisar al administrador»
  if yo.rol <> 'admin' then
    insert into public.avisos (quien, partes, revision) values (auth.uid(), p_partes, nueva)
    on conflict (quien) where atendido is null do update set partes = excluded.partes, revision = excluded.revision, creado = now();
  end if;
  -- los demás: los administradores ya tienen el aviso de publicar si lo mandó un editor
  for d in select id from public.perfiles where activo and id <> auth.uid() and (yo.rol = 'admin' or rol <> 'admin') loop
    perform privado.notificar(d, 'compartido', 'trabajo', yo.nombre || ' avisó cambios en ' || p_partes,
      coalesce(nullif(privado.resumen(p_nota, 200), ''), 'Ya los ves en Contenido.'), '/panel', auth.uid()::text);
  end loop;
  return nueva;
end $$;

/* ---------- publicar ---------- */

-- Como publicar(revision), y además lo anota y le avisa a todo el equipo. p_partes: lo que sale, ya con su nombre.
create function public.publicar(p_revision integer, p_partes text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare b public.borrador; nueva bigint; d uuid; esperan uuid[]; quien_fue text;
begin
  if not privado.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into b from public.borrador where id = 1 for update;
  if b.contenido is null then raise exception 'sin_borrador' using errcode = 'P0001'; end if;
  if b.revision <> p_revision then raise exception 'conflicto' using errcode = 'P0001'; end if;
  p_partes := left(coalesce(nullif(btrim(p_partes), ''), 'la web'), 400);
  -- a quien avisó le llega «publicó tus cambios»; a los demás, este
  select coalesce(array_agg(quien), '{}') into esperan from public.avisos where atendido is null;
  insert into public.versiones (contenido, revision, publicado_por) values (b.contenido, b.revision, auth.uid()) returning id into nueva;
  update public.avisos set atendido = now(), publicado = true where atendido is null;
  perform privado.anotar_nota('contenido', 'publicado', null, jsonb_build_object('partes', p_partes), null);
  quien_fue := coalesce(privado.nombre_de(auth.uid()), 'Un administrador');
  for d in select id from public.perfiles where activo and id <> auth.uid() and not (id = any (esperan)) loop
    perform privado.notificar(d, 'publicado', 'trabajo', quien_fue || ' publicó ' || p_partes || '. Ya se ve en la web', '', '/', 'web');
  end loop;
  return nueva;
end $$;

/* ---------- diseños ---------- */

create function privado.registrar_diseno() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then perform privado.anotar('disenos', 'nueva', null, jsonb_build_object('nombre', new.nombre));
  elsif tg_op = 'DELETE' then perform privado.anotar('disenos', 'quitada', jsonb_build_object('nombre', old.nombre), null);
  elsif old.nombre is distinct from new.nombre or old.datos is distinct from new.datos then
    perform privado.anotar('disenos', 'cambio', jsonb_build_object('nombre', old.nombre), jsonb_build_object('nombre', new.nombre));
  end if;
  return null;
end $$;
create trigger registrar after insert or update or delete on public.plantillas for each row execute function privado.registrar_diseno();

revoke all on function privado.anotar_nota(text, text, jsonb, jsonb, text), privado.anotar_aviso(jsonb, jsonb, text), privado.registrar_diseno()
  from public, anon, authenticated;
revoke all on function public.guardar_mis_cambios(jsonb, jsonb), public.compartir(jsonb, integer, text, text), public.publicar(integer, text)
  from public, anon, authenticated;
grant execute on function public.guardar_mis_cambios(jsonb, jsonb), public.compartir(jsonb, integer, text, text), public.publicar(integer, text) to authenticated;

notify pgrst, 'reload schema';
