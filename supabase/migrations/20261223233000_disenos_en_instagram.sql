-- Los diseños de Instagram ahora guardan cada capa (textos, fotos, franjas) para poder abrirlos otra vez, y ocupan más.
-- Sube el tope del dato; las imágenes van en el almacén, no aquí. Se puede ejecutar más de una vez.
alter table public.instagram drop constraint if exists instagram_medios_check;
alter table public.instagram add constraint instagram_medios_check
  check (jsonb_typeof(medios) = 'array' and jsonb_array_length(medios) between 1 and 10 and pg_column_size(medios) < 200000);
