-- Tipos de negocio: con un límite viejo puesto, el 04 lo quita y deja guardar bar y ropa.
alter table public.aliados add column if not exists carta_tipo_negocio text;
alter table public.aliados add constraint tipo_viejo check (carta_tipo_negocio in ('restaurante', 'otro'));
\o /dev/null
\i supabase/04_tipos_negocio.sql
\o
insert into public.aliados (id, nombre, carta_tipo_negocio) values ('e5000000-0000-0000-0000-000000000002', 'Bar', 'bar');
do $$ begin raise notice 'ok: tipos de negocio'; end $$;
