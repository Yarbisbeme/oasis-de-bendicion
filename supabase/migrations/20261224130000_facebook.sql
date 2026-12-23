-- Publicar también en la página de Facebook lo que sale en Instagram. Se puede ejecutar más de una vez.
-- Estas columnas solo las cambia el servidor: el equipo no tiene permiso para tocarlas.
alter table public.instagram
  -- null: no se pidió · pedida: espera a que salga en Instagram · subiendo: todavía no se ve nada · enviando: el último paso ·
  -- publicada · fallo: no salió · duda: se cortó justo al publicar y hay que mirar la página
  add column if not exists facebook text check (facebook in ('pedida', 'subiendo', 'enviando', 'publicada', 'fallo', 'duda')),
  add column if not exists facebook_enviado timestamptz,
  add column if not exists facebook_fallo text,
  add column if not exists facebook_enlace text;
create index if not exists instagram_en_facebook on public.instagram (facebook) where facebook is not null and facebook <> 'publicada';

-- igual que con la hora: si alguien la cambia después de aprobada, hay que volver a decidirlo
create or replace function privado.nueva_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.fallo := null;
  new.programada := null;
  new.facebook := null;
  return new;
end $$;

-- el reloj también termina lo que se quedó a medias en Facebook
create or replace function privado.reloj_instagram() returns void
language plpgsql set search_path = '' as $$
declare
  a_donde text := (select direccion from privado.reloj);
begin
  if a_donde is not null and exists (
    select 1 from public.instagram
    where (estado = 'pendiente' and programada <= now() and (enviado is null or enviado < now() - interval '5 minutes'))
       or (estado = 'enviando' and enviado < now() - interval '2 minutes')
       or (estado = 'publicada' and facebook = 'pedida' and publicado < now() - interval '2 minutes')
       or (estado = 'publicada' and facebook in ('subiendo', 'enviando') and facebook_enviado < now() - interval '6 minutes')
  ) then
    perform net.http_get(url := a_donde, timeout_milliseconds := 15000);
  end if;
end $$;
