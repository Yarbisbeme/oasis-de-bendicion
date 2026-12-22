-- Reserva: fotos y frases que la web usa sola cuando pasan 7 días sin publicar.
-- Regla general: el equipo propone, un administrador aprueba y solo lo aprobado llega a la web.

create table public.reserva (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('foto', 'frase')),
  datos jsonb not null check (jsonb_typeof(datos) = 'object' and pg_column_size(datos) < 5000),
  aprobado boolean not null default false,
  usado timestamptz,
  creado timestamptz not null default now(),
  creado_por uuid default auth.uid() references public.perfiles (id) on delete set null
);
create index reserva_por_autor on public.reserva (creado_por);

create table public.automatico (
  id smallint primary key default 1 check (id = 1),
  activo boolean not null default true,
  -- qué lugar de la portada toca cambiar
  turno integer not null default 0
);
insert into public.automatico (id) values (1);

alter table public.versiones add column automatica boolean not null default false;

alter table public.reserva enable row level security;
alter table public.automatico enable row level security;
revoke all on public.reserva, public.automatico from anon, authenticated;
grant select, delete on public.reserva to authenticated;
grant insert (tipo, datos, aprobado) on public.reserva to authenticated;
grant update (aprobado) on public.reserva to authenticated;
grant select on public.automatico to authenticated;
grant update (activo) on public.automatico to authenticated;
grant all on public.reserva, public.automatico to service_role;

create policy "el equipo ve la reserva" on public.reserva for select to authenticated
  using ((select privado.es_equipo()));
create policy "el equipo propone y un admin aprueba" on public.reserva for insert to authenticated
  with check ((select privado.es_admin()) or ((select privado.es_equipo()) and not aprobado));
create policy "un admin aprueba" on public.reserva for update to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "un editor solo quita lo que falta aprobar" on public.reserva for delete to authenticated
  using ((select privado.es_admin()) or ((select privado.es_equipo()) and not aprobado));
create policy "el equipo ve si está encendido" on public.automatico for select to authenticated
  using ((select privado.es_equipo()));
create policy "un admin lo enciende o lo apaga" on public.automatico for update to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));

-- Publica un cambio automático. El servidor propone el contenido; aquí se comprueba, sin que nadie más publique a la vez,
-- que de verdad toca. Devuelve null si no toca, así que llamarla de más no hace nada.
create function public.publicar_automatico(p_contenido jsonb, p_version bigint, p_piezas bigint[]) returns bigint
language plpgsql security definer set search_path = '' as $$
declare b public.borrador; v public.versiones; nueva bigint; zona text;
begin
  select * into b from public.borrador where id = 1 for update;
  select * into v from public.versiones order by id desc limit 1;
  if not (select activo from public.automatico where id = 1) or v.id is distinct from p_version then return null; end if;
  if (v.publicado at time zone 'America/Santo_Domingo')::date + 7 > (now() at time zone 'America/Santo_Domingo')::date then return null; end if;
  if cardinality(p_piezas) = 0 or (select count(*) from public.reserva where id = any (p_piezas) and aprobado) <> cardinality(p_piezas) then return null; end if;
  -- solo puede tocar la portada y la frase
  if (p_contenido - 'muro' - 'frase') is distinct from (v.contenido - 'muro' - 'frase') then
    raise exception 'fuera_de_lugar' using errcode = 'P0001';
  end if;

  insert into public.versiones (contenido, revision, automatica) values (p_contenido, b.revision, true) returning id into nueva;
  update public.reserva set usado = now() where id = any (p_piezas);
  update public.automatico set turno = turno + 1 where id = 1;

  -- el borrador sigue a la web solo en lo que nadie estaba cambiando
  if b.contenido is not null then
    foreach zona in array array['muro', 'frase'] loop
      if (b.contenido -> zona) is not distinct from (v.contenido -> zona) then
        b.contenido := (b.contenido - zona) || case when p_contenido ? zona then jsonb_build_object(zona, p_contenido -> zona) else '{}'::jsonb end;
      end if;
    end loop;
    update public.borrador set contenido = b.contenido, revision = revision + 1 where id = 1 and contenido is distinct from b.contenido;
  end if;
  return nueva;
end $$;
revoke all on function public.publicar_automatico(jsonb, bigint, bigint[]) from public, anon, authenticated;
grant execute on function public.publicar_automatico(jsonb, bigint, bigint[]) to service_role;
