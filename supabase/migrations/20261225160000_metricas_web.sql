-- Más medidas de la web: hasta dónde bajan, cuánto se quedan, a qué hora entran, desde qué país y si vuelven.
-- Siguen siendo solo sumas por día: nada identifica a una persona ni permite seguirla.

alter table public.visitas drop constraint visitas_tipo_check;
alter table public.visitas add constraint visitas_tipo_check check (tipo in (
  'visita', 'origen', 'pagina', 'ministerio', 'accion',
  'seccion', 'tiempo', 'segundos', 'salida', 'hora', 'pais', 'vuelve'));

-- Cada par [tipo, valor] suma uno; un tercer número suma esa cantidad (los segundos que se quedaron).
create or replace function public.contar(p_eventos jsonb) returns void
language sql set search_path = '' as $$
  insert into public.visitas as v (dia, tipo, valor, total)
  select (now() at time zone 'America/Santo_Domingo')::date, e ->> 0, e ->> 1,
         sum(greatest(1, least(coalesce((e ->> 2)::int, 1), 3600)))
    from jsonb_array_elements(p_eventos) e
   group by e ->> 0, e ->> 1
  on conflict (dia, tipo, valor) do update set total = v.total + excluded.total;
$$;

revoke all on function public.contar(jsonb) from public, anon, authenticated;
grant execute on function public.contar(jsonb) to service_role;

notify pgrst, 'reload schema';
