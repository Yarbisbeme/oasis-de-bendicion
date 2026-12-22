-- El panel ya entrega fotos de menos de 1 MB y videos de unos 2 MB. Este es el tope que nadie puede saltarse:
-- lo pone el almacén, aunque el archivo no pase por el panel. No toca lo que ya está subido.
update storage.buckets set file_size_limit = 8388608 where id = 'medios';
