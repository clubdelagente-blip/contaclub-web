-- Correo automático de vencimiento.
create function pg_temp.ok(boolean, text) returns void language plpgsql as $$ begin if $1 is not true then raise exception 'FALLA: %', $2; end if; raise notice 'ok: %', $2; end $$;
create function pg_temp.a(n int) returns uuid language sql as $$ select ('f8000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.falla(q text, espera text, t text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then if sqlerrm not like espera then raise exception 'FALLA: % -> %', t, sqlerrm; end if; raise notice 'ok: %', t; return; end; raise exception 'FALLA: % no dio error', t; end $$;
select set_config('prueba.uid', '', false), set_config('prueba.rol', 'service_role', false);
truncate net.pedidas restart identity; delete from public.aliados;
insert into public.contaclub_planes (id, nombre, mensualidad, nivel) values (pg_temp.a(50), 'Pro <x>', 49900, 2);
insert into public.contaclub_planes (id, nombre, mensualidad, porcentaje_volumen) values (pg_temp.a(51), 'Por %', null, .003);
insert into auth.users (id, email) select pg_temp.a(n), 'n' || n || '@x.co' from generate_series(1, 13) n;
insert into public.perfiles (id, rol) values (pg_temp.a(99), 'admin'); insert into auth.users (id, email) values (pg_temp.a(99), 'admin@x.co');
insert into public.aliados (id, user_id, nombre, contaclub_standalone) select pg_temp.a(n), pg_temp.a(n), 'N' || n || ' & <b>', true from generate_series(1, 13) n;
create function pg_temp.pon(n int, prueba int, pagado int, activo boolean default true, plan int default null, comp text default null) returns void language sql as $$
  update public.aliados set contaclub_prueba_hasta = public.contaclub_hoy() + prueba, contaclub_pagado_hasta = public.contaclub_hoy() + pagado, contaclub_activo = activo, contaclub_plan_id = pg_temp.a(plan), contaclub_implementacion_comprobante_url = comp, contaclub_meses = 1 where id = pg_temp.a(n) $$;
select pg_temp.pon(1, 2, null); select pg_temp.pon(2, 0, null); select pg_temp.pon(3, 3, null); select pg_temp.pon(4, -1, null);
select pg_temp.pon(5, -20, 5, true, 50); select pg_temp.pon(6, -20, 0, true, 50); select pg_temp.pon(7, -20, 6, true, 50); select pg_temp.pon(8, -20, -1, true, 50);
select pg_temp.pon(9, 2, null, false); select pg_temp.pon(10, 2, null, true, 50, 'https://x/contaclub-implementacion-n-1999999999999-ab.jpg');
select pg_temp.pon(11, -20, 3, true, 51); select pg_temp.pon(12, 1, null);
-- Renovó: el comprobante viejo es anterior a su pago, sí se le avisa.
select pg_temp.pon(13, -20, 4, true, 50, 'https://x/contaclub-implementacion-n-1600000000000-ab.jpg');
insert into public.contaclub_pagos (negocio_id, plan_id, monto, incluye_implementacion, meses) values (pg_temp.a(13), pg_temp.a(50), 49900, false, 1);
select pg_temp.ok((select string_agg(substr(nombre, 2, 2)::text || tipo, ',' order by negocio_id) from public.contaclub_avisos_pendientes()) = '1 prueba_2,2 prueba_0,5 plan_5,6 plan_0,12prueba_2,13plan_5', 'solo a quien le toca');
select pg_temp.ok(public.contaclub_avisar_vencimientos() = 0 and not exists (select 1 from public.contaclub_avisos), 'apagado no envía ni anota');

select set_config('prueba.uid', pg_temp.a(1)::text, false), set_config('prueba.rol', 'authenticated', false); set role authenticated;
select pg_temp.falla($$select public.contaclub_avisos_ver()$$, 'No autorizado', 'un negocio no ve los avisos');
select pg_temp.falla($$select public.contaclub_avisos_guardar(true, null, 're_1234567890abc')$$, 'No autorizado', 'ni cambia la clave');
select pg_temp.falla($$select public.contaclub_avisos_probar()$$, 'No autorizado', 'ni envía correos');
select pg_temp.falla($$select public.contaclub_avisar_vencimientos()$$, 'permission denied%', 'ni dispara el envío');
select pg_temp.falla($$select public.contaclub_aviso_enviar(gen_random_uuid(), 'a@a.co', '{}')$$, 'permission denied%', 'ni usa el envío para otra cosa');
select pg_temp.falla($$select * from public.contaclub_avisos$$, 'permission denied%', 'ni lee los correos');
reset role; select set_config('prueba.uid', pg_temp.a(99)::text, false); set role authenticated;
select pg_temp.falla($$select public.contaclub_avisos_guardar(true, null, null)$$, 'Primero pega%', 'no se prende sin clave');
select pg_temp.falla($$select public.contaclub_avisos_guardar(true, null, 'hola')$$, 'Esa clave%', 'revisa la clave');
select pg_temp.falla($$select public.contaclub_avisos_guardar(true, 'a@b', 're_1234567890abc')$$, 'Revisa el correo%', 'revisa el correo de respuesta');
select public.contaclub_avisos_guardar(true, ' Hola@x.co ', 're_1234567890abc');
select public.contaclub_avisos_guardar(true, 'hola@x.co', null);
select pg_temp.ok((public.contaclub_avisos_ver()->>'clave')::boolean and public.contaclub_avisos_ver()::text not like '%re_123%', 'la clave queda y no se devuelve');
select pg_temp.ok(public.contaclub_avisos_probar() = 'admin@x.co', 'la muestra le llega al Admin');
select pg_temp.falla($$select public.contaclub_avisos_probar()$$, 'Acabas de%', 'sin repetir muestras seguidas');
reset role; select set_config('prueba.uid', '', false), set_config('prueba.rol', 'service_role', false); truncate net.pedidas restart identity;

select pg_temp.ok(public.contaclub_avisar_vencimientos() = 6, 'envía seis');
select pg_temp.ok((select count(*) = 6 from net.pedidas), 'seis correos');
select pg_temp.ok((select bool_and(headers->>'Authorization' = 'Bearer re_1234567890abc' and body->>'reply_to' = 'hola@x.co' and body->>'html' like '%&amp; &lt;b&gt;%' and body->>'html' not like '%<b>%' and body->>'html' not like '%<x>%' and body->>'html' is not null and body->>'text' is not null) from net.pedidas), 'correo completo y sin código colado');
select pg_temp.ok(exists (select 1 from net.pedidas where body->>'subject' = 'Tu prueba de ContaClub termina en 2 días' and body->'to' = '["n1@x.co"]') and exists (select 1 from net.pedidas where body->>'subject' = 'Tu prueba de ContaClub termina mañana') and exists (select 1 from net.pedidas where body->>'text' like '%$49.900%' and body->>'subject' = 'Tu plan de ContaClub vence en 5 días'), 'dice los días y el valor');
select pg_temp.ok(public.contaclub_avisar_vencimientos() = 0, 'no repite');
insert into net._http_response select id, case when id <= 2 then 429 else 200 end, '{}', null from net.pedidas;
select pg_temp.ok(public.contaclub_avisar_vencimientos() = 2, 'reintenta solo los que fallaron');
select pg_temp.ok((select count(*) = 4 from public.contaclub_avisos where estado = 'enviado'), 'y anota los enviados');
select pg_temp.ok((select count(*) = 6 from (select distinct headers->>'Idempotency-Key' from net.pedidas) k), 'con la misma llave, para no llegar doble');
update public.aliados set contaclub_prueba_hasta = contaclub_prueba_hasta + 7 where id = pg_temp.a(2);
select pg_temp.ok(public.contaclub_avisar_vencimientos() = 0, 'si le alargan la prueba, espera');
update public.aliados set contaclub_prueba_hasta = public.contaclub_hoy() + 1 where id = pg_temp.a(2);
select pg_temp.ok(public.contaclub_avisar_vencimientos() = 1, 'y le avisa de la fecha nueva');

update public.contaclub_avisos set estado = 'fallo', intentos = 4 where negocio_id = pg_temp.a(5);
select pg_temp.ok(public.contaclub_avisar_vencimientos() = 0, 'cuatro intentos al día y para');
update public.contaclub_avisos set intento_en = now() - interval '21 hours' where negocio_id = pg_temp.a(5);
select pg_temp.ok(public.contaclub_avisar_vencimientos() = 1, 'al otro día vuelve a intentar');
