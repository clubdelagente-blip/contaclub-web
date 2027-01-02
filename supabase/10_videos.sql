-- ContaClub -- videos de los productos.
-- Correr en el Supabase de CONTACLUB, después del 09. Se puede repetir.
--
-- Cada producto puede tener un video corto (hasta 15 segundos). La foto sigue
-- igual y sirve de portada mientras el video carga.
begin;

alter table public.negocio_carta_productos add column if not exists video_url text;

-- Si el depósito de fotos limita qué archivos recibe o cuánto pesan, se abre
-- lo justo para un video ya preparado por la plataforma.
update storage.buckets
   set allowed_mime_types = case when allowed_mime_types is null or array['video/mp4', 'video/webm'] <@ allowed_mime_types or 'video/*' = any (allowed_mime_types) then allowed_mime_types
                                 else allowed_mime_types || array(select t from unnest(array['video/mp4', 'video/webm']) t where not t = any (allowed_mime_types)) end,
       file_size_limit = case when file_size_limit is null or file_size_limit >= 31457280 then file_size_limit else 31457280 end
 where id = 'contenido';

commit;
notify pgrst, 'reload schema';

select 'listo' as videos,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'negocio_carta_productos' and column_name = 'video_url') as columna,
       (select count(*) from storage.buckets where id = 'contenido') as deposito;
