-- Panel de contenido: equipo, borrador, versiones publicadas y archivos.
-- Regla general: el equipo prepara el borrador, un administrador publica y el público solo ve la última versión.

create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 80),
  correo text not null,
  rol text not null default 'editor' check (rol in ('admin', 'editor')),
  activo boolean not null default true,
  debe_cambiar_clave boolean not null default true,
  creado timestamptz not null default now()
);

create table public.borrador (
  id smallint primary key default 1 check (id = 1),
  contenido jsonb,
  revision integer not null default 0,
  actualizado timestamptz,
  actualizado_por uuid references public.perfiles (id) on delete set null,
  constraint contenido_objeto check (contenido is null or jsonb_typeof(contenido) = 'object'),
  constraint contenido_tamano check (contenido is null or pg_column_size(contenido) < 300000)
);
insert into public.borrador (id) values (1);

create table public.versiones (
  id bigint generated always as identity primary key,
  contenido jsonb not null,
  revision integer not null,
  publicado timestamptz not null default now(),
  publicado_por uuid references public.perfiles (id) on delete set null
);
create index versiones_por_autor on public.versiones (publicado_por);
create index borrador_por_autor on public.borrador (actualizado_por);

-- Quién es quién. Una cuenta sin perfil activo no puede hacer nada.
create function privado.es_equipo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles where id = (select auth.uid()) and activo);
$$;
create function privado.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles where id = (select auth.uid()) and activo and rol = 'admin');
$$;
revoke all on all functions in schema privado from public, anon;
grant execute on function privado.es_equipo(), privado.es_admin() to authenticated;

alter table public.perfiles enable row level security;
alter table public.borrador enable row level security;
alter table public.versiones enable row level security;

revoke all on public.perfiles, public.borrador, public.versiones from anon, authenticated;
grant select on public.perfiles, public.borrador, public.versiones to authenticated;
grant insert (id, nombre, correo, rol) on public.perfiles to authenticated;
grant update (nombre, rol, activo, debe_cambiar_clave) on public.perfiles to authenticated;
grant all on public.perfiles, public.borrador, public.versiones to service_role;

create policy "el equipo se ve entre sí" on public.perfiles for select to authenticated
  using ((select privado.es_equipo()));
create policy "un admin agrega personas" on public.perfiles for insert to authenticated
  with check ((select privado.es_admin()));
-- nadie se quita a sí mismo el acceso: así siempre queda un administrador
create policy "un admin cambia a los demás" on public.perfiles for update to authenticated
  using ((select privado.es_admin()) and id <> (select auth.uid()))
  with check ((select privado.es_admin()) and id <> (select auth.uid()));
create policy "el equipo ve el borrador" on public.borrador for select to authenticated
  using ((select privado.es_equipo()));
create policy "el equipo ve el historial" on public.versiones for select to authenticated
  using ((select privado.es_equipo()));

-- El borrador y las versiones solo cambian por estas funciones.
create function public.guardar_borrador(p_contenido jsonb, p_revision integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare nueva integer;
begin
  if not privado.es_equipo() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.borrador
     set contenido = p_contenido, revision = revision + 1, actualizado = now(), actualizado_por = auth.uid()
   where id = 1 and revision = p_revision
  returning revision into nueva;
  -- otra persona guardó antes: no se pisa su trabajo
  if nueva is null then raise exception 'conflicto' using errcode = 'P0001'; end if;
  return nueva;
end $$;

create function public.publicar(p_revision integer) returns bigint
language plpgsql security definer set search_path = '' as $$
declare b public.borrador; nueva bigint;
begin
  if not privado.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into b from public.borrador where id = 1 for update;
  if b.contenido is null then raise exception 'sin_borrador' using errcode = 'P0001'; end if;
  if b.revision <> p_revision then raise exception 'conflicto' using errcode = 'P0001'; end if;
  insert into public.versiones (contenido, revision, publicado_por)
  values (b.contenido, b.revision, auth.uid()) returning id into nueva;
  return nueva;
end $$;

-- Lo único que ve el público.
create function public.contenido_publicado() returns jsonb
language sql stable security definer set search_path = '' as $$
  select contenido from public.versiones order by id desc limit 1;
$$;

create function public.clave_cambiada() returns void
language sql security definer set search_path = '' as $$
  update public.perfiles set debe_cambiar_clave = false where id = auth.uid() and activo;
$$;

revoke all on function public.guardar_borrador(jsonb, integer), public.publicar(integer),
  public.contenido_publicado(), public.clave_cambiada() from public, anon, authenticated;
grant execute on function public.guardar_borrador(jsonb, integer), public.publicar(integer), public.clave_cambiada() to authenticated;
grant execute on function public.contenido_publicado() to anon, authenticated;

-- Archivos: cualquiera los ve en la web, solo el equipo los sube y nadie los reemplaza (cada subida tiene su propio nombre).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medios', 'medios', true, 52428800, array['image/webp', 'image/jpeg', 'video/mp4', 'video/quicktime', 'video/webm']);

create policy "el equipo sube archivos" on storage.objects for insert to authenticated
  with check (bucket_id = 'medios' and (select privado.es_equipo()));
