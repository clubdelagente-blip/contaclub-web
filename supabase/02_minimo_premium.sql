-- ContaClub -- mínimo mensual para planes que cobran por % (Premium).
-- Correr en el Supabase de CONTACLUB, después de 01_cobros.sql.
-- Solo aplica a negocios registrados desde "minimo_desde": los anteriores
-- conservan sus condiciones.
begin;

alter table public.contaclub_planes
  add column if not exists minimo_mensual integer check (minimo_mensual > 0),
  add column if not exists minimo_desde date not null default public.contaclub_hoy();

update public.contaclub_planes set minimo_mensual = 49900
where nombre = 'Premium' and mensualidad is null and minimo_mensual is null;

-- La llama el Admin justo después de calcular_cobros_contaclub: sube al
-- mínimo los cobros pendientes que quedaron por debajo, y crea el de quien no
-- tuvo ventas. No toca cobros pagados, ni el mes de registro (incompleto), ni
-- los 2 meses gratis después de pagar la implementación.
create or replace function public.contaclub_aplicar_minimo(p_mes date)
returns integer language plpgsql security definer set search_path = '' as $$
declare v record; v_mes date := date_trunc('month', p_mes)::date; v_n integer := 0;
begin
  if not public.contaclub_es_admin() then raise exception 'No autorizado'; end if;
  for v in
    select a.id, p.minimo_mensual
    from public.aliados a
    join public.contaclub_planes p on p.id = a.contaclub_plan_id
    join auth.users u on u.id = a.user_id
    where p.mensualidad is null and p.minimo_mensual is not null
      and a.contaclub_activo is distinct from false
      and (u.created_at at time zone 'America/Bogota')::date between p.minimo_desde and v_mes
      and (a.contaclub_implementacion_pagada_en is null
        or (a.contaclub_implementacion_pagada_en at time zone 'America/Bogota')::date + interval '2 months' <= v_mes)
  loop
    if exists (select 1 from public.contaclub_cobros_mensuales c where c.negocio_id = v.id and c.mes::date = v_mes) then
      update public.contaclub_cobros_mensuales c set monto_cobro = v.minimo_mensual
      where c.negocio_id = v.id and c.mes::date = v_mes and c.estado = 'pendiente' and coalesce(c.monto_cobro, 0) < v.minimo_mensual;
      if found then v_n := v_n + 1; end if;
    else
      insert into public.contaclub_cobros_mensuales (negocio_id, mes, facturacion_total, monto_cobro, estado)
      values (v.id, v_mes, 0, v.minimo_mensual, 'pendiente');
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
revoke execute on function public.contaclub_aplicar_minimo(date) from public, anon;
grant execute on function public.contaclub_aplicar_minimo(date) to authenticated;

commit;

select nombre, mensualidad, porcentaje_volumen, minimo_mensual, minimo_desde from public.contaclub_planes order by orden;
