-- Recordatorios del Admin a las cuentas.
create function pg_temp.ok(boolean, text) returns void language plpgsql as $$ begin if $1 is not true then raise exception 'FALLA: %', $2; end if; raise notice 'ok: %', $2; end $$;
create function pg_temp.a(n int) returns uuid language sql as $$ select ('f9000000-0000-0000-0000-00000000000' || n)::uuid $$;
select set_config('prueba.uid', '', false), set_config('prueba.rol', 'service_role', false);
insert into auth.users (id) select pg_temp.a(n) from generate_series(1, 3) n;
insert into public.perfiles (id, rol) values (pg_temp.a(3), 'admin');
insert into public.aliados (id, user_id, nombre, contaclub_standalone) select pg_temp.a(n), pg_temp.a(n), 'N' || n, true from generate_series(1, 2) n;
select set_config('prueba.uid', pg_temp.a(3)::text, false), set_config('prueba.rol', 'authenticated', false); set role authenticated;
insert into public.contaclub_recordatorios (id, negocio_id, canal, mensaje, creado_en) values
  (pg_temp.a(4), pg_temp.a(1), 'panel', 'viejo', now() - interval '2 days'), (pg_temp.a(5), pg_temp.a(1), 'panel', 'nuevo', now() - interval '1 day'),
  (pg_temp.a(6), pg_temp.a(1), 'whatsapp', 'wa', now() - interval '3 days'), (pg_temp.a(7), pg_temp.a(2), 'panel', 'otro', now());
select pg_temp.ok((select count(*) = 4 from public.contaclub_recordatorios), 'el Admin escribe y ve todos');
select set_config('prueba.uid', pg_temp.a(1)::text, false);
select pg_temp.ok((select string_agg(mensaje, ',' order by creado_en) = 'viejo,nuevo' from public.contaclub_recordatorios), 'el negocio ve solo los de su panel');
do $$ begin insert into public.contaclub_recordatorios (negocio_id, mensaje) values ('f9000000-0000-0000-0000-000000000002', 'x'); raise exception 'FALLA: un negocio pudo escribir'; exception when insufficient_privilege then raise notice 'ok: un negocio no escribe'; end $$;
do $$ begin update public.contaclub_recordatorios set mensaje = 'x'; raise exception 'FALLA: pudo cambiarlo'; exception when insufficient_privilege then raise notice 'ok: ni los cambia'; end $$;
select public.contaclub_recordatorio_visto(pg_temp.a(5)), public.contaclub_recordatorio_visto(pg_temp.a(7), true), public.contaclub_recordatorio_visto(pg_temp.a(6), true);
reset role;
select pg_temp.ok((select string_agg(mensaje, ',') = 'nuevo' from public.contaclub_recordatorios where visto_en is not null), 'marca visto solo el suyo');
set role authenticated; select public.contaclub_recordatorio_visto(pg_temp.a(5), true); reset role;
select pg_temp.ok((select string_agg(mensaje, ',' order by creado_en) = 'viejo,nuevo' from public.contaclub_recordatorios where cerrado_en is not null), 'al cerrar se van los anteriores');
set role anon;
do $$ begin perform 1 from public.contaclub_recordatorios; raise exception 'FALLA: lectura sin sesión'; exception when insufficient_privilege then raise notice 'ok: sin sesión no se lee'; end $$;
reset role;
