-- Visitas de la web. Solo se guardan sumas por día: nada identifica a una persona ni permite seguirla.

create table public.visitas (
  dia date not null,
  tipo text not null check (tipo in ('visita', 'origen', 'pagina', 'ministerio', 'accion')),
  valor text not null check (char_length(valor) between 1 and 40),
  total integer not null default 1 check (total > 0),
  primary key (dia, tipo, valor)
);

alter table public.visitas enable row level security;
revoke all on public.visitas from anon, authenticated;
grant select on public.visitas to authenticated;
grant select, insert, update, delete on public.visitas to service_role;
create policy "el equipo ve las visitas" on public.visitas for select to authenticated
  using ((select privado.es_equipo()));

-- Suma uno a cada par [tipo, valor]. Solo la llama el servidor de la web, después de revisar los datos.
create function public.contar(p_eventos jsonb) returns void
language sql set search_path = '' as $$
  insert into public.visitas as v (dia, tipo, valor)
  select distinct (now() at time zone 'America/Santo_Domingo')::date, e ->> 0, e ->> 1
    from jsonb_array_elements(p_eventos) e
  on conflict (dia, tipo, valor) do update set total = v.total + 1;
$$;

-- Lo que muestra el panel, desde un día hasta hoy. Los permisos son los de la tabla.
create function public.metricas(p_desde date) returns jsonb
language sql stable set search_path = '' as $$
  with h as (select (now() at time zone 'America/Santo_Domingo')::date as hoy)
  select jsonb_build_object(
    'hoy', h.hoy,
    'primero', (select min(dia) from public.visitas),
    'dias', (select coalesce(jsonb_object_agg(dia, total), '{}') from (
      select dia, sum(total) as total from public.visitas where tipo = 'visita' and dia between p_desde and h.hoy group by dia) d),
    'anterior', (select coalesce(sum(total), 0) from public.visitas
      where tipo = 'visita' and dia < p_desde and dia >= p_desde - (h.hoy - p_desde + 1)),
    'totales', (select coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'valor', valor, 'total', total) order by total desc, valor), '[]') from (
      select tipo, valor, sum(total) as total from public.visitas where dia between p_desde and h.hoy group by tipo, valor) t))
  from h;
$$;

revoke all on function public.contar(jsonb), public.metricas(date) from public, anon, authenticated;
grant execute on function public.contar(jsonb) to service_role;
grant execute on function public.metricas(date) to authenticated;
