-- Prueba de supabase/01_cobros.sql sobre un Postgres vacío (nunca sobre la
-- base real). Uso: pruebas/cobros.sh
\set ON_ERROR_STOP on
set client_min_messages = warning;
create function pg_temp.como(p_uid text, p_rol text) returns void language plpgsql as $$
begin perform set_config('prueba.uid', coalesce(p_uid, ''), false); perform set_config('prueba.rol', p_rol, false); end $$;
create function pg_temp.ok(p boolean, p_que text) returns void language plpgsql as $$
begin if p is not true then raise exception 'FALLA: %', p_que; end if; raise notice 'ok: %', p_que; end $$;
create function pg_temp.neg(n int) returns public.aliados language sql as $$
  select a from public.aliados a where id = ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
set client_min_messages = notice;

insert into public.contaclub_planes (id, nombre, mensualidad, implementacion) values
 ('a0000000-0000-0000-0000-000000000001', 'Pro', 49900, 0), ('a0000000-0000-0000-0000-000000000002', 'Premium', null, 400000),
 ('a0000000-0000-0000-0000-000000000003', 'ConImpl', 50000, 100000);
insert into public.perfiles values ('c0000000-0000-0000-0000-000000000001', 'admin');

\o /dev/null
select pg_temp.como('b0000000-0000-0000-0000-000000000001', 'authenticated');
insert into public.aliados (id, contaclub_activo, contaclub_pagado_hasta) values ('00000000-0000-0000-0000-000000000001', true, '2099-01-01');
select pg_temp.ok(not (pg_temp.neg(1)).contaclub_activo and (pg_temp.neg(1)).contaclub_pagado_hasta is null, 'sin plan nace inactiva aunque el navegador diga lo contrario');
insert into public.aliados (id, contaclub_activo, contaclub_plan_id) values ('00000000-0000-0000-0000-000000000002', true, 'a0000000-0000-0000-0000-000000000001');
select pg_temp.ok(not (pg_temp.neg(2)).contaclub_activo, 'Pro nace inactiva');
insert into public.aliados (id, contaclub_activo, contaclub_plan_id) values ('00000000-0000-0000-0000-000000000003', false, 'a0000000-0000-0000-0000-000000000002');
select pg_temp.ok((pg_temp.neg(3)).contaclub_activo, 'Premium nace activa');
update public.aliados set contaclub_activo = true, contaclub_implementacion_pagada = true, contaclub_pagado_hasta = '2099-01-01', nombre = 'x' where id = (pg_temp.neg(2)).id;
select pg_temp.ok(not (pg_temp.neg(2)).contaclub_activo and not (pg_temp.neg(2)).contaclub_implementacion_pagada and (pg_temp.neg(2)).contaclub_pagado_hasta is null and (pg_temp.neg(2)).nombre = 'x', 'no puede activarse solo, pero sí editar su nombre');
update public.aliados set contaclub_plan_id = 'a0000000-0000-0000-0000-000000000001' where id = (pg_temp.neg(1)).id;
select pg_temp.ok((pg_temp.neg(1)).contaclub_plan_id is not null and not (pg_temp.neg(1)).contaclub_activo, 'elige Pro y sigue inactiva hasta pagar');
do $$ begin insert into public.perfiles values ('b0000000-0000-0000-0000-000000000009', 'admin'); raise exception 'FALLA: se hizo admin';
exception when others then if sqlerrm <> 'No autorizado' then raise; end if; raise notice 'ok: nadie se vuelve admin'; end $$;
do $$ begin perform public.contaclub_pago_manual('00000000-0000-0000-0000-000000000002'); raise exception 'FALLA: +1 mes sin ser admin';
exception when others then if sqlerrm <> 'No autorizado' then raise; end if; raise notice 'ok: +1 mes solo admin'; end $$;

select pg_temp.como(null, 'service_role');
insert into public.contaclub_pagos (referencia, negocio_id, plan_id, monto) values
 ('r1', '00000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 49900),
 ('r2', '00000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 49900);
select pg_temp.ok(public.contaclub_aplicar_pago('r1', 'w', 'APPROVED', 100, 'COP') = 'monto_no_coincide' and not (pg_temp.neg(2)).contaclub_activo, 'un monto distinto no activa');
select pg_temp.ok(public.contaclub_aplicar_pago('otra', 'w', 'APPROVED', 100, 'COP') = 'desconocido', 'referencia ajena se ignora');
select pg_temp.ok(public.contaclub_aplicar_pago('r1', 'w', 'DECLINED', 4990000, 'COP') = 'rechazado', 'rechazo');
select pg_temp.ok(public.contaclub_aplicar_pago('r1', 'w', 'APPROVED', 4990000, 'COP') = 'aprobado', 'reintento aprobado');
select pg_temp.ok((pg_temp.neg(2)).contaclub_activo and (pg_temp.neg(2)).contaclub_pagado_hasta = (public.contaclub_hoy() + interval '1 month')::date, 'activa y suma un mes');
select pg_temp.ok(public.contaclub_aplicar_pago('r1', 'w', 'APPROVED', 4990000, 'COP') = 'repetido' and (pg_temp.neg(2)).contaclub_pagado_hasta = (public.contaclub_hoy() + interval '1 month')::date, 'aviso repetido no suma otro');
select public.contaclub_aplicar_pago('r2', 'w2', 'APPROVED', 4990000, 'COP');
select pg_temp.ok((pg_temp.neg(2)).contaclub_pagado_hasta = ((public.contaclub_hoy() + interval '1 month')::date + interval '1 month')::date, 'pagar antes no pierde días');

select pg_temp.como(null, '');
update public.aliados set contaclub_pagado_hasta = public.contaclub_hoy() - 5 where id = (pg_temp.neg(2)).id;
select pg_temp.ok(public.contaclub_suspender_vencidos() = 0, 'dentro de la gracia no suspende');
update public.aliados set contaclub_pagado_hasta = public.contaclub_hoy() - 6 where id = (pg_temp.neg(2)).id;
update public.aliados set contaclub_activo = true where id = (pg_temp.neg(1)).id;
select pg_temp.ok(public.contaclub_suspender_vencidos() = 1 and not (pg_temp.neg(2)).contaclub_activo and (pg_temp.neg(1)).contaclub_activo and (pg_temp.neg(3)).contaclub_activo, 'suspende solo al vencido; sin fecha y Premium siguen');
select pg_temp.como('b0000000-0000-0000-0000-000000000001', 'authenticated');
update public.aliados set contaclub_plan_id = 'a0000000-0000-0000-0000-000000000002' where id = (pg_temp.neg(2)).id;
select pg_temp.ok(not (pg_temp.neg(2)).contaclub_activo and (pg_temp.neg(2)).contaclub_plan_id = 'a0000000-0000-0000-0000-000000000001', 'vencido no entra gratis por Premium');

select pg_temp.como('c0000000-0000-0000-0000-000000000001', 'authenticated');
select public.contaclub_pago_manual((pg_temp.neg(2)).id);
select pg_temp.ok((pg_temp.neg(2)).contaclub_activo and (pg_temp.neg(2)).contaclub_pagado_hasta > public.contaclub_hoy(), 'admin registra transferencia y reactiva');
update public.aliados set contaclub_plan_id = 'a0000000-0000-0000-0000-000000000003', contaclub_activo = false where id = (pg_temp.neg(1)).id;
select public.contaclub_pago_manual((pg_temp.neg(1)).id); select public.contaclub_pago_manual((pg_temp.neg(1)).id);
select pg_temp.ok((select array_agg(monto order by monto) from public.contaclub_pagos where negocio_id = (pg_temp.neg(1)).id) = array[50000,150000] and (pg_temp.neg(1)).contaclub_implementacion_pagada, 'la implementación se cobra una sola vez');
insert into public.contaclub_cobros_mensuales (negocio_id) values ((pg_temp.neg(2)).id), ((pg_temp.neg(3)).id);
select pg_temp.ok((select count(*) from public.contaclub_cobros_mensuales) = 1, 'sin doble cobro del plan fijo; el de % sigue');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.contaclub_aplicar_pago(text,text,text,bigint,text)', 'execute') and not has_function_privilege('anon', 'public.contaclub_extender(uuid,uuid,integer,boolean)', 'execute') and not has_table_privilege('authenticated', 'public.contaclub_pagos', 'insert'), 'el navegador no puede aplicar pagos');
