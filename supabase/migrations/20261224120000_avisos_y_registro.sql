-- Avisos: un editor avisa de que hay cambios listos y un administrador los publica.
-- Registro: quién cambió cada cosa. Lo escribe la base al guardar; desde el panel nadie puede agregar, cambiar ni borrar nada.

create table public.avisos (
  id bigint generated always as identity primary key,
  quien uuid not null references public.perfiles (id) on delete cascade,
  -- las partes de la web que tenían cambios, ya con su nombre
  partes text not null check (char_length(partes) between 1 and 400),
  -- la del borrador al avisar: si después cambia, se puede avisar otra vez
  revision integer not null,
  creado timestamptz not null default now(),
  atendido timestamptz,
  -- true: se atendió publicando · false: un administrador lo quitó
  publicado boolean not null default false
);
-- cada persona tiene un solo aviso en espera: avisar de nuevo lo actualiza
create unique index avisos_en_espera on public.avisos (quien) where atendido is null;
create index avisos_por_persona on public.avisos (quien, id desc);

create table public.registro (
  id bigint generated always as identity primary key,
  cuando timestamptz not null default now(),
  quien uuid references public.perfiles (id) on delete set null,
  -- se copia: el registro se entiende aunque la cuenta ya no exista
  nombre text not null,
  area text not null check (area in ('contenido', 'instagram', 'reserva', 'asistente', 'equipo')),
  -- en contenido, el campo (muro, textos.calle); en lo demás, lo que se hizo
  campo text not null,
  antes jsonb,
  despues jsonb
);
create index registro_por_campo on public.registro (area, campo, id desc);
create index registro_por_autor on public.registro (quien);
create index registro_por_fecha on public.registro (cuando);

alter table public.avisos enable row level security;
alter table public.registro enable row level security;
revoke all on public.avisos, public.registro from anon, authenticated;
grant select on public.avisos, public.registro to authenticated;
grant all on public.avisos, public.registro to service_role;
create policy "cada quien ve su aviso y un admin los ve todos" on public.avisos for select to authenticated
  using ((select privado.es_admin()) or ((select privado.es_equipo()) and quien = (select auth.uid())));
create policy "el equipo ve el registro; las cuentas, solo un admin" on public.registro for select to authenticated
  using ((select privado.es_admin()) or ((select privado.es_equipo()) and area <> 'equipo'));

/* ---------- registro ---------- */

-- Sin sesión (tareas del servidor) no anota nada.
create function privado.anotar(p_area text, p_campo text, p_antes jsonb, p_despues jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.registro (quien, nombre, area, campo, antes, despues)
  select id, nombre, p_area, p_campo, p_antes, p_despues from public.perfiles where id = auth.uid();
$$;

-- El panel guarda cada segundo mientras se escribe: lo seguido de una misma persona en un mismo campo es un solo cambio.
create function privado.anotar_campo(p_campo text, p_antes jsonb, p_despues jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.registro;
begin
  if p_antes is not distinct from p_despues then return; end if;
  select * into u from public.registro where area = 'contenido' and campo = p_campo order by id desc limit 1;
  if u.quien = auth.uid() and u.cuando > now() - interval '30 minutes'
     and u.cuando > coalesce((select publicado from public.versiones order by id desc limit 1), '-infinity') then
    -- lo dejó como estaba: no cambió nada
    if u.antes is not distinct from p_despues then delete from public.registro where id = u.id;
    else update public.registro set despues = p_despues, cuando = now() where id = u.id; end if;
  else
    perform privado.anotar('contenido', p_campo, p_antes, p_despues);
  end if;
end $$;

create function privado.anotar_contenido(p_antes jsonb, p_despues jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare k text; ta jsonb := coalesce(p_antes -> 'textos', '{}'); td jsonb := coalesce(p_despues -> 'textos', '{}');
begin
  for k in select jsonb_object_keys(p_antes || p_despues) loop
    if k <> 'textos' then perform privado.anotar_campo(k, p_antes -> k, p_despues -> k); end if;
  end loop;
  for k in select jsonb_object_keys(ta || td) loop
    perform privado.anotar_campo('textos.' || k, ta -> k, td -> k);
  end loop;
end $$;

create or replace function public.guardar_borrador(p_contenido jsonb, p_revision integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare b public.borrador; antes jsonb;
begin
  if not privado.es_equipo() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into b from public.borrador where id = 1 for update;
  -- otra persona guardó antes: no se pisa su trabajo
  if b.revision is distinct from p_revision then raise exception 'conflicto' using errcode = 'P0001'; end if;
  update public.borrador
     set contenido = p_contenido, revision = revision + 1, actualizado = now(), actualizado_por = auth.uid()
   where id = 1;
  -- el primer borrador parte de lo publicado
  antes := coalesce(b.contenido, (select contenido from public.versiones order by id desc limit 1));
  if antes is not null then perform privado.anotar_contenido(antes, p_contenido); end if;
  return b.revision + 1;
end $$;

create function privado.registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'instagram' then
    if tg_op = 'INSERT' then perform privado.anotar('instagram', 'nueva', null, jsonb_build_object('texto', new.texto));
    elsif tg_op = 'DELETE' then perform privado.anotar('instagram', 'quitada', jsonb_build_object('texto', old.texto), null);
    elsif old.texto is distinct from new.texto or old.medios is distinct from new.medios then
      perform privado.anotar('instagram', 'cambio', jsonb_build_object('texto', old.texto), jsonb_build_object('texto', new.texto, 'medios', old.medios is distinct from new.medios));
    end if;
  elsif tg_table_name = 'reserva' then
    if tg_op = 'INSERT' then perform privado.anotar('reserva', case when new.aprobado then 'agregada' else 'propuesta' end, null, new.datos);
    elsif tg_op = 'DELETE' then perform privado.anotar('reserva', 'quitada', old.datos, null);
    elsif old.aprobado is distinct from new.aprobado then perform privado.anotar('reserva', 'aprobada', null, new.datos); end if;
  elsif tg_table_name = 'automatico' then
    if old.activo is distinct from new.activo then perform privado.anotar('reserva', case when new.activo then 'encendida' else 'apagada' end, null, null); end if;
  elsif tg_table_name = 'asistente' then
    if old.perfil is distinct from new.perfil then perform privado.anotar('asistente', 'perfil', old.perfil, new.perfil); end if;
  elsif tg_table_name = 'perfiles' then
    if tg_op = 'INSERT' then perform privado.anotar('equipo', 'alta', null, jsonb_build_object('persona', new.nombre, 'rol', new.rol));
    else
      if old.rol is distinct from new.rol then perform privado.anotar('equipo', 'permiso', jsonb_build_object('rol', old.rol), jsonb_build_object('persona', new.nombre, 'rol', new.rol)); end if;
      if old.activo is distinct from new.activo then perform privado.anotar('equipo', case when new.activo then 'acceso' else 'sin_acceso' end, null, jsonb_build_object('persona', new.nombre)); end if;
      if new.debe_cambiar_clave and not old.debe_cambiar_clave then perform privado.anotar('equipo', 'clave', null, jsonb_build_object('persona', new.nombre)); end if;
    end if;
  end if;
  return null;
end $$;
create trigger registrar after insert or update or delete on public.instagram for each row execute function privado.registrar();
create trigger registrar after insert or update or delete on public.reserva for each row execute function privado.registrar();
create trigger registrar after update on public.automatico for each row execute function privado.registrar();
create trigger registrar after update on public.asistente for each row execute function privado.registrar();
create trigger registrar after insert or update on public.perfiles for each row execute function privado.registrar();
revoke all on function privado.anotar(text, text, jsonb, jsonb), privado.anotar_campo(text, jsonb, jsonb),
  privado.anotar_contenido(jsonb, jsonb), privado.registrar() from public, anon, authenticated;

-- se guarda un año
select cron.schedule('limpiar-registro', '25 7 * * *', $$delete from public.registro where cuando < now() - interval '1 year'$$);

/* ---------- avisos ---------- */

create function public.avisar(p_partes text) returns public.avisos
language plpgsql security definer set search_path = '' as $$
declare a public.avisos; b public.borrador;
begin
  if not privado.es_equipo() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into b from public.borrador where id = 1 for update;
  if b.contenido is null or b.contenido is not distinct from (select contenido from public.versiones order by id desc limit 1) then
    raise exception 'sin_cambios' using errcode = 'P0001';
  end if;
  insert into public.avisos (quien, partes, revision) values (auth.uid(), p_partes, b.revision)
  on conflict (quien) where atendido is null do update set partes = excluded.partes, revision = excluded.revision, creado = now()
  returning * into a;
  return a;
end $$;

-- Lo quita un administrador sin publicar.
create function public.quitar_aviso(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.avisos set atendido = now() where id = p_id and atendido is null;
end $$;

create or replace function public.publicar(p_revision integer) returns bigint
language plpgsql security definer set search_path = '' as $$
declare b public.borrador; nueva bigint;
begin
  if not privado.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into b from public.borrador where id = 1 for update;
  if b.contenido is null then raise exception 'sin_borrador' using errcode = 'P0001'; end if;
  if b.revision <> p_revision then raise exception 'conflicto' using errcode = 'P0001'; end if;
  insert into public.versiones (contenido, revision, publicado_por)
  values (b.contenido, b.revision, auth.uid()) returning id into nueva;
  -- sale todo el borrador, así que los avisos en espera quedan atendidos
  update public.avisos set atendido = now(), publicado = true where atendido is null;
  return nueva;
end $$;

revoke all on function public.avisar(text), public.quitar_aviso(bigint) from public, anon, authenticated;
grant execute on function public.avisar(text), public.quitar_aviso(bigint) to authenticated;
