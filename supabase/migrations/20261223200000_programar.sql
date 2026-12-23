-- Programar publicaciones de Instagram. Se puede ejecutar más de una vez.
-- La hora solo la pone el servidor, después de comprobar que la pide un administrador: el equipo no tiene permiso para cambiar esta columna.
alter table public.instagram add column if not exists programada timestamptz;
create index if not exists instagram_programadas on public.instagram (programada) where estado = 'pendiente' and programada is not null;

-- si alguien la cambia después de aprobada, pierde la hora: nada sale sin que un administrador lo haya visto
create or replace function privado.nueva_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.fallo := null;
  new.programada := null;
  return new;
end $$;

-- El reloj. Mira cada minuto y solo llama a la web si hay algo que publicar o que terminar.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

-- A qué dirección avisar. No se escribe aquí: la pone la web, que es quien sabe cuál es la suya.
create table if not exists privado.reloj (
  unica boolean primary key default true check (unica),
  direccion text not null check (direccion ~ '^https?://')
);
revoke all on privado.reloj from public, anon, authenticated;

create or replace function public.conectar_reloj(p_direccion text) returns void
language sql security definer set search_path = '' as $$
  insert into privado.reloj (direccion) values (p_direccion)
  on conflict (unica) do update set direccion = excluded.direccion where reloj.direccion <> excluded.direccion;
$$;
revoke all on function public.conectar_reloj(text) from public, anon, authenticated;
grant execute on function public.conectar_reloj(text) to service_role;

create or replace function privado.reloj_instagram() returns void
language plpgsql set search_path = '' as $$
declare
  a_donde text := (select direccion from privado.reloj);
begin
  if a_donde is not null and exists (
    select 1 from public.instagram
    where (estado = 'pendiente' and programada <= now() and (enviado is null or enviado < now() - interval '5 minutes'))
       or (estado = 'enviando' and enviado < now() - interval '2 minutes')
  ) then
    perform net.http_get(url := a_donde, timeout_milliseconds := 15000);
  end if;
end $$;
revoke all on function privado.reloj_instagram() from public, anon, authenticated;

select cron.schedule('instagram', '* * * * *', 'select privado.reloj_instagram()');
-- cada vuelta deja un registro y nadie los borra solo
select cron.schedule('limpiar-registros', '15 7 * * *', $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);
