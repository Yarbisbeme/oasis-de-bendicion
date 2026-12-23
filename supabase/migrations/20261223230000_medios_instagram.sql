-- Los archivos de Instagram van en un cubo aparte y son temporales: el servidor los borra cuando la publicación sale o se quita.
-- Instagram los descarga por su cuenta, así que tiene que ser público. Se puede ejecutar más de una vez.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('instagram', 'instagram', true, 8388608, array['image/webp', 'image/jpeg', 'video/mp4'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- igual que en "medios": el equipo sube y nadie borra ni cambia nada desde el navegador
drop policy if exists "el equipo sube archivos de instagram" on storage.objects;
create policy "el equipo sube archivos de instagram" on storage.objects for insert to authenticated
  with check (bucket_id = 'instagram' and (select privado.es_equipo()));
