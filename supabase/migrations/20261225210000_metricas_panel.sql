-- Métricas del panel: comparar con el período anterior, ver fechas propias y saber qué actividad ven y por qué volante llegan.
-- Siguen siendo solo sumas por día.

alter table public.visitas drop constraint visitas_tipo_check;
alter table public.visitas add constraint visitas_tipo_check check (tipo in (
  'visita', 'origen', 'pagina', 'ministerio', 'accion',
  'seccion', 'tiempo', 'segundos', 'salida', 'hora', 'pais', 'vuelve',
  'actividad', 'volante'));

-- Lo que muestra el panel entre dos días, los dos incluidos. Los permisos son los de la tabla.
create function public.metricas_entre(p_desde date, p_hasta date) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'hoy', (now() at time zone 'America/Santo_Domingo')::date,
    'primero', (select min(dia) from public.visitas),
    'dias', (select coalesce(jsonb_object_agg(dia, total), '{}') from (
      select dia, sum(total) as total from public.visitas where tipo = 'visita' and dia between p_desde and p_hasta group by dia) d),
    'totales', (select coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'valor', valor, 'total', total) order by total desc, valor), '[]') from (
      select tipo, valor, sum(total) as total from public.visitas where dia between p_desde and p_hasta group by tipo, valor) t));
$$;

revoke all on function public.metricas_entre(date, date) from public, anon, authenticated;
grant execute on function public.metricas_entre(date, date) to authenticated;

notify pgrst, 'reload schema';
