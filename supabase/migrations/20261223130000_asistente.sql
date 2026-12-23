-- Asistente: lo que la IA debe saber de la iglesia y que no está en la web (cómo habla, a quién, qué evita, qué pasa ahora).
-- Solo lo ve y lo cambia el equipo. La IA nunca entra a la base: el servidor lee esto y se lo pasa en cada pedido.

create table public.asistente (
  id smallint primary key default 1 check (id = 1),
  perfil jsonb not null default '{}'::jsonb check (jsonb_typeof(perfil) = 'object' and pg_column_size(perfil) < 20000),
  -- cambia con cada edición: si dos personas editan a la vez, la segunda lo sabe
  revision integer not null default 0,
  actualizado timestamptz,
  actualizado_por uuid references public.perfiles (id) on delete set null
);
insert into public.asistente (id) values (1);
create index asistente_por_autor on public.asistente (actualizado_por);

create function privado.asistente_cambio() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.actualizado := now();
  new.actualizado_por := (select auth.uid());
  return new;
end $$;
revoke all on function privado.asistente_cambio() from public, anon, authenticated;
create trigger asistente_cambio before update on public.asistente
  for each row execute function privado.asistente_cambio();

alter table public.asistente enable row level security;
revoke all on public.asistente from anon, authenticated;
grant select on public.asistente to authenticated;
grant update (perfil) on public.asistente to authenticated;
grant all on public.asistente to service_role;

create policy "el equipo ve el perfil del asistente" on public.asistente for select to authenticated
  using ((select privado.es_equipo()));
create policy "el equipo cambia el perfil del asistente" on public.asistente for update to authenticated
  using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
