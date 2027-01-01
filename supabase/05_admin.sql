-- ContaClub -- datos para el panel de administración.
-- Correr en el Supabase de CONTACLUB, después de 01_cobros.sql. Se puede
-- repetir. No cambia cuentas ni pagos existentes.
--  1. Gastos de ContaClub (hosting, publicidad...), para ver cuánto queda.
--  2. Registrar el pago de una implementación con el valor que se recibió.
--  3. Resumen por negocio: correo, registro, último ingreso y ventas por mes.
-- Todo es solo para el Admin.
begin;

create table if not exists public.contaclub_gastos (
  id uuid primary key default gen_random_uuid(),
  concepto text not null check (char_length(btrim(concepto)) between 1 and 80),
  monto integer not null check (monto > 0),
  fecha date not null default public.contaclub_hoy(),
  cada_mes boolean not null default false,
  hasta date, -- último día en que se repite; vacío = sigue
  created_at timestamptz not null default now()
);
alter table public.contaclub_gastos enable row level security;
revoke all on public.contaclub_gastos from anon, authenticated;
grant select, insert, update, delete on public.contaclub_gastos to authenticated;
grant all on public.contaclub_gastos to service_role;
drop policy if exists contaclub_gastos_admin on public.contaclub_gastos;
create policy contaclub_gastos_admin on public.contaclub_gastos for all to authenticated
  using (public.contaclub_es_admin()) with check (public.contaclub_es_admin());

-- Marca la implementación como pagada y deja el valor en el historial.
create or replace function public.contaclub_pago_implementacion(p_negocio uuid, p_monto integer)
returns void language plpgsql security definer set search_path = '' as $$
declare v_neg public.aliados;
begin
  if not public.contaclub_es_admin() then raise exception 'No autorizado'; end if;
  if p_monto is null or p_monto <= 0 then raise exception 'Escribe cuánto pagó'; end if;
  select * into v_neg from public.aliados where id = p_negocio for update;
  if v_neg.id is null then raise exception 'No encontramos ese negocio'; end if;
  if v_neg.contaclub_implementacion_pagada then raise exception 'La implementación ya estaba pagada'; end if;
  insert into public.contaclub_pagos (negocio_id, plan_id, monto, incluye_implementacion)
  values (p_negocio, null, p_monto, true); -- sin plan: todo el valor es implementación
  update public.aliados set contaclub_implementacion_pagada = true, contaclub_implementacion_pagada_en = now() where id = p_negocio;
end $$;

-- "ventas" trae los últimos 12 meses: {"2027-01": 420000, ...}
create or replace function public.contaclub_admin_resumen()
returns table (negocio_id uuid, correo text, registrado timestamptz, ultimo_ingreso timestamptz, productos bigint, ventas jsonb)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.contaclub_es_admin() then raise exception 'No autorizado'; end if;
  return query
  select a.id, u.email::text, u.created_at, u.last_sign_in_at,
    (select count(*) from public.negocio_carta_productos p where p.negocio_id = a.id),
    coalesce((select jsonb_object_agg(m.mes, m.total) from (
      select to_char(i.fecha::date, 'YYYY-MM') as mes, sum(i.monto) as total
      from public.negocio_ingresos i
      where i.negocio_id = a.id and i.fecha::date >= (date_trunc('month', public.contaclub_hoy()) - interval '11 months')::date
      group by 1) m), '{}'::jsonb)
  from public.aliados a left join auth.users u on u.id = a.user_id
  where a.contaclub_standalone;
end $$;

revoke execute on function public.contaclub_pago_implementacion(uuid, integer) from public, anon;
revoke execute on function public.contaclub_admin_resumen() from public, anon;
grant execute on function public.contaclub_pago_implementacion(uuid, integer) to authenticated;
grant execute on function public.contaclub_admin_resumen() to authenticated;

commit;

select 'Panel de administración' as revision, 'listo' as resultado;
