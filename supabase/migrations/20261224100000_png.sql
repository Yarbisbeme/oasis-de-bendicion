-- PNG en los dos cubos: Safari no sabe crear webp con transparencia, y los logos y las imágenes de los diseños la necesitan.
-- Se puede ejecutar más de una vez.
update storage.buckets set allowed_mime_types = array_append(allowed_mime_types, 'image/png')
where id in ('medios', 'instagram') and not ('image/png' = any (allowed_mime_types));
