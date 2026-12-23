-- Instagram: el equipo prepara publicaciones y un administrador las envía.
-- Regla general: lo que ya se está enviando o se publicó no lo cambia nadie desde el panel, solo el servidor.

create table public.instagram (
  id bigint generated always as identity primary key,
  texto text not null default '' check (char_length(texto) <= 2200),
  medios jsonb not null check (jsonb_typeof(medios) = 'array' and jsonb_array_length(medios) between 1 and 10 and pg_column_size(medios) < 20000),
  -- pendiente: se puede cambiar · enviando: Instagram la prepara · publicada: ya salió
  estado text not null default 'pendiente' check (estado in ('pendiente', 'enviando', 'publicada')),
  -- cambia con cada edición: nadie publica algo distinto de lo que vio
  revision integer not null default 0,
  -- lo que Instagram preparó. Solo se puede publicar una vez, así que nunca sale repetida
  contenedor text,
  enviado timestamptz,
  enlace text,
  publicado timestamptz,
  -- por qué no salió la última vez
  fallo text,
  creado timestamptz not null default now(),
  creado_por uuid default auth.uid() references public.perfiles (id) on delete set null
);
create index instagram_por_autor on public.instagram (creado_por);

create function privado.nueva_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.fallo := null;
  return new;
end $$;
revoke all on function privado.nueva_revision() from public, anon, authenticated;
create trigger instagram_revision before update of texto, medios on public.instagram
  for each row execute function privado.nueva_revision();

-- El permiso de Instagram, que se renueva solo. No lo lee nadie del equipo: únicamente el servidor.
create table public.instagram_permiso (
  id smallint primary key default 1 check (id = 1),
  token text not null,
  -- de qué INSTAGRAM_TOKEN salió: si en Vercel ponen otro, este deja de usarse
  semilla text not null,
  vence timestamptz not null,
  renovado timestamptz not null default now()
);

alter table public.instagram enable row level security;
alter table public.instagram_permiso enable row level security;
revoke all on public.instagram, public.instagram_permiso from anon, authenticated;
grant select, delete on public.instagram to authenticated;
grant insert (texto, medios), update (texto, medios) on public.instagram to authenticated;
grant all on public.instagram, public.instagram_permiso to service_role;

create policy "el equipo ve las publicaciones" on public.instagram for select to authenticated
  using ((select privado.es_equipo()));
create policy "el equipo prepara publicaciones" on public.instagram for insert to authenticated
  with check ((select privado.es_equipo()));
create policy "el equipo cambia lo pendiente" on public.instagram for update to authenticated
  using ((select privado.es_equipo()) and estado = 'pendiente') with check ((select privado.es_equipo()) and estado = 'pendiente');
create policy "un editor solo quita lo suyo" on public.instagram for delete to authenticated
  using (estado = 'pendiente' and ((select privado.es_admin()) or ((select privado.es_equipo()) and creado_por = (select auth.uid()))));
