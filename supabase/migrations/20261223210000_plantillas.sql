-- Plantillas de diseño que guarda el equipo desde el editor de Diseños. Las de la iglesia están en el código.
-- Cualquiera del equipo las ve y guarda nuevas; un editor solo borra las suyas y un administrador cualquiera.

create table public.plantillas (
  id bigint generated always as identity primary key,
  nombre text not null check (char_length(nombre) between 1 and 40),
  -- fondo y capas; el servidor comprueba su forma al guardar y al leer
  datos jsonb not null check (jsonb_typeof(datos) = 'object' and pg_column_size(datos) < 40000),
  creada timestamptz not null default now(),
  creado_por uuid default auth.uid() references public.perfiles (id) on delete set null
);
create index plantillas_por_autor on public.plantillas (creado_por);

alter table public.plantillas enable row level security;
revoke all on public.plantillas from anon, authenticated;
grant select, delete on public.plantillas to authenticated;
grant insert (nombre, datos) on public.plantillas to authenticated;
grant all on public.plantillas to service_role;

create policy "el equipo ve las plantillas" on public.plantillas for select to authenticated
  using ((select privado.es_equipo()));
create policy "el equipo guarda plantillas" on public.plantillas for insert to authenticated
  with check ((select privado.es_equipo()));
create policy "un editor solo borra las suyas" on public.plantillas for delete to authenticated
  using ((select privado.es_admin()) or ((select privado.es_equipo()) and creado_por = (select auth.uid())));
