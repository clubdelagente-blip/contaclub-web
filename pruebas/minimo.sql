-- Mínimo mensual del plan por % (corre después de cobros.sql)
\set ON_ERROR_STOP on
truncate public.contaclub_cobros_mensuales, public.contaclub_pagos, public.aliados cascade;
select set_config('prueba.uid', '', false), set_config('prueba.rol', '', false) \g /dev/null
update public.contaclub_planes set minimo_mensual = 49900, minimo_desde = '2027-01-01' where nombre = 'Premium';
insert into auth.users select ('d0000000-0000-0000-0000-00000000000' || n)::uuid, f::timestamptz from (values
 (1,'2026-12-01'),(2,'2027-01-10'),(3,'2027-01-10'),(4,'2027-01-10'),(5,'2027-01-10'),(6,'2027-02-10'),(7,'2027-01-10'),(8,'2027-01-10')) t(n,f);
insert into public.aliados (id, user_id, contaclub_activo, contaclub_plan_id, contaclub_implementacion_pagada_en)
 select id, id, right(id::text,1) <> '8', 'a0000000-0000-0000-0000-000000000002', case when right(id::text,1) = '5' then '2027-01-15'::timestamptz end from auth.users;
insert into public.contaclub_cobros_mensuales (negocio_id, mes, monto_cobro, estado) values
 ('d0000000-0000-0000-0000-000000000001','2027-02-01',15000,'pendiente'),('d0000000-0000-0000-0000-000000000002','2027-02-01',15000,'pendiente'),
 ('d0000000-0000-0000-0000-000000000003','2027-02-01',90000,'pendiente'),('d0000000-0000-0000-0000-000000000007','2027-02-01',15000,'pagado');
select set_config('prueba.uid', 'c0000000-0000-0000-0000-000000000001', false), set_config('prueba.rol', 'authenticated', false) \g /dev/null
select public.contaclub_aplicar_minimo('2027-02-01'), public.contaclub_aplicar_minimo('2027-02-01') \g /dev/null
do $$ declare v text; begin
  select string_agg(right(negocio_id::text,1) || ':' || monto_cobro, ' ' order by negocio_id) into v from public.contaclub_cobros_mensuales;
  -- 1 cliente anterior; 2 sube; 3 ya superaba; 4 sin ventas; 5 meses gratis; 6 mes de registro; 7 ya pagado; 8 inactivo
  if v <> '1:15000 2:49900 3:90000 4:49900 7:15000' then raise exception 'FALLA mínimo: %', v; end if;
  raise notice 'ok: mínimo solo a quien corresponde';
  perform public.contaclub_aplicar_minimo('2027-03-01');
  if (select count(*) from public.contaclub_cobros_mensuales where mes = '2027-03-01' and negocio_id::text like '%5') <> 0 then raise exception 'FALLA: marzo sigue gratis'; end if;
  perform public.contaclub_aplicar_minimo('2027-04-01');
  if (select count(*) from public.contaclub_cobros_mensuales where mes = '2027-04-01' and negocio_id::text like '%5') <> 1 then raise exception 'FALLA: abril ya se cobra'; end if;
  raise notice 'ok: se respetan los 2 meses gratis';
  perform set_config('prueba.uid', 'd0000000-0000-0000-0000-000000000001', false);
  begin perform public.contaclub_aplicar_minimo('2027-02-01'); raise exception 'FALLA: no admin';
  exception when others then if sqlerrm <> 'No autorizado' then raise; end if; raise notice 'ok: solo admin'; end;
end $$;
