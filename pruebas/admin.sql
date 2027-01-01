-- Panel de administración: solo el Admin ve el resumen, los gastos y registra implementaciones.
alter table auth.users add column email text, add column last_sign_in_at timestamptz;
alter table public.aliados add column contaclub_standalone boolean default true;
create table public.negocio_ingresos (negocio_id uuid, monto numeric, fecha date);
create table public.negocio_carta_productos (negocio_id uuid);
insert into auth.users (id, created_at, email) values ('d0000000-0000-0000-0000-000000000009', now(), 'x@x.co');
insert into public.aliados (id, user_id, nombre, contaclub_implementacion_pagada) values ('e9000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000009', 'Prueba', false);
insert into public.negocio_ingresos select 'e9000000-0000-0000-0000-000000000001', 1000, d from unnest(array[public.contaclub_hoy(), public.contaclub_hoy(), public.contaclub_hoy() - 400]) d;
create policy todo on public.contaclub_gastos as permissive for select to anon using (false);
do $$ declare r record; n int; begin
  perform set_config('prueba.uid', 'd0000000-0000-0000-0000-000000000009', false); perform set_config('prueba.rol', 'authenticated', false);
  begin perform * from public.contaclub_admin_resumen(); raise exception 'FALLA: un negocio vio el resumen'; exception when raise_exception then if sqlerrm <> 'No autorizado' then raise; end if; end;
  begin perform public.contaclub_pago_implementacion('e9000000-0000-0000-0000-000000000001', 5); raise exception 'FALLA: un negocio registró un pago'; exception when raise_exception then if sqlerrm <> 'No autorizado' then raise; end if; end;
  set local role authenticated;
  begin insert into public.contaclub_gastos (concepto, monto) values ('x', 1); raise exception 'FALLA: un negocio anotó gastos'; exception when insufficient_privilege then null; end;
  perform set_config('prueba.uid', 'c0000000-0000-0000-0000-000000000001', false);
  insert into public.contaclub_gastos (concepto, monto, cada_mes) values ('Supabase', 100000, true);
  perform public.contaclub_pago_implementacion('e9000000-0000-0000-0000-000000000001', 350000);
  begin perform public.contaclub_pago_implementacion('e9000000-0000-0000-0000-000000000001', 350000); raise exception 'FALLA: cobró dos veces'; exception when raise_exception then if sqlerrm not like 'La implementación ya%' then raise; end if; end;
  select * into r from public.contaclub_admin_resumen() where negocio_id = 'e9000000-0000-0000-0000-000000000001';
  if r.correo <> 'x@x.co' or r.ventas <> jsonb_build_object(to_char(public.contaclub_hoy(), 'YYYY-MM'), 2000) then raise exception 'FALLA: resumen %', r; end if;
  reset role;
  select count(*) into n from public.contaclub_pagos where negocio_id = 'e9000000-0000-0000-0000-000000000001' and monto = 350000 and incluye_implementacion and plan_id is null;
  if n <> 1 then raise exception 'FALLA: no quedó el pago'; end if;
  raise notice 'ok: panel de administración';
end $$;
