-- ============================================================
-- ContaClub -- cobro de mensualidades.
-- Correr UNA vez en el SQL Editor del proyecto de Supabase de CONTACLUB
-- (no el del Club). Se puede volver a correr sin dañar nada.
--
-- Qué hace:
--  1. Fecha de vencimiento por negocio (contaclub_pagado_hasta). Los
--     negocios que ya existen quedan SIN fecha, y sin fecha nunca se
--     suspenden: el Admin decide cuándo empieza a contar cada uno.
--  2. Un negocio ya no puede activarse a sí mismo desde el navegador.
--  3. Historial de pagos (contaclub_pagos), en línea y manuales.
--  4. Suspensión automática diaria, 5 días después del vencimiento.
-- ============================================================
begin;

alter table public.aliados add column if not exists contaclub_pagado_hasta date;
alter table public.contaclub_config add column if not exists wompi_activo boolean not null default false;

create table if not exists public.contaclub_pagos (
  id uuid primary key default gen_random_uuid(),
  referencia text not null unique,
  negocio_id uuid not null references public.aliados(id) on delete cascade,
  plan_id uuid references public.contaclub_planes(id) on delete set null,
  monto integer not null check (monto >= 0),
  meses integer not null default 1 check (meses in (0, 1)),
  incluye_implementacion boolean not null default false,
  origen text not null default 'wompi' check (origen in ('wompi', 'manual')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'rechazado', 'anulado')),
  wompi_id text,
  created_at timestamptz not null default now(),
  pagado_en timestamptz
);
create index if not exists contaclub_pagos_negocio_idx on public.contaclub_pagos (negocio_id, created_at desc);

create or replace function public.contaclub_hoy() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Bogota')::date
$$;

create or replace function public.contaclub_es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and rol = 'admin')
$$;

-- El historial se lee; solo lo escriben las funciones de abajo y el servidor.
alter table public.contaclub_pagos enable row level security;
revoke all on public.contaclub_pagos from anon, authenticated;
grant select on public.contaclub_pagos to authenticated;
grant all on public.contaclub_pagos to service_role;
drop policy if exists contaclub_pagos_leer on public.contaclub_pagos;
create policy contaclub_pagos_leer on public.contaclub_pagos for select to authenticated
  using (public.contaclub_es_admin()
    or negocio_id in (select id from public.aliados where user_id = auth.uid()));

-- ---------- Blindaje: el navegador no decide si una cuenta está activa ----------
create or replace function public.contaclub_proteger_cobro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_plan public.contaclub_planes;
begin
  -- Servidor, tareas programadas y SQL Editor pasan; el Admin también.
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') or public.contaclub_es_admin() then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.contaclub_implementacion_pagada := old.contaclub_implementacion_pagada;
    new.contaclub_implementacion_pagada_en := old.contaclub_implementacion_pagada_en;
    new.contaclub_pagado_hasta := old.contaclub_pagado_hasta;
    new.contaclub_activo := old.contaclub_activo;
    if new.contaclub_plan_id is not distinct from old.contaclub_plan_id then return new; end if;
    -- El plan solo lo cambia el negocio mientras su cuenta está inactiva.
    if old.contaclub_activo is distinct from false then
      new.contaclub_plan_id := old.contaclub_plan_id;
      return new;
    end if;
  else
    new.contaclub_implementacion_pagada := false;
    new.contaclub_implementacion_pagada_en := null;
    new.contaclub_pagado_hasta := null;
  end if;

  select * into v_plan from public.contaclub_planes where id = new.contaclub_plan_id and activo;
  if v_plan.id is null then
    new.contaclub_plan_id := null;
    new.contaclub_activo := false;
  elsif tg_op = 'UPDATE' and old.contaclub_pagado_hasta is not null and v_plan.mensualidad is null then
    -- Con la mensualidad vencida no se entra gratis pasándose al plan por %.
    new.contaclub_plan_id := old.contaclub_plan_id;
  else
    new.contaclub_activo := v_plan.mensualidad is null;
  end if;
  return new;
end $$;

drop trigger if exists contaclub_proteger_cobro on public.aliados;
create trigger contaclub_proteger_cobro before insert or update on public.aliados
  for each row execute function public.contaclub_proteger_cobro();

-- Nadie se vuelve admin desde el navegador (lo de arriba depende de ese rol).
create or replace function public.contaclub_proteger_rol() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') and new.rol = 'admin'
     and (tg_op = 'INSERT' or old.rol is distinct from 'admin')
     and not public.contaclub_es_admin() then
    raise exception 'No autorizado';
  end if;
  return new;
end $$;
drop trigger if exists contaclub_proteger_rol on public.perfiles;
create trigger contaclub_proteger_rol before insert or update on public.perfiles
  for each row execute function public.contaclub_proteger_rol();

-- ---------- Aplicar un pago ----------
-- Suma el mes desde el vencimiento (o desde hoy si ya venció) y activa.
create or replace function public.contaclub_extender(p_negocio uuid, p_plan uuid, p_meses integer, p_impl boolean)
returns date language plpgsql security definer set search_path = '' as $$
declare v_hasta date;
begin
  update public.aliados set
    contaclub_plan_id = coalesce(p_plan, contaclub_plan_id),
    contaclub_activo = true,
    contaclub_pagado_hasta = case when p_meses > 0
      then (greatest(coalesce(contaclub_pagado_hasta, public.contaclub_hoy()), public.contaclub_hoy()) + make_interval(months => p_meses))::date
      else contaclub_pagado_hasta end,
    contaclub_implementacion_pagada_en = case when p_impl and contaclub_implementacion_pagada is not true
      then now() else contaclub_implementacion_pagada_en end,
    contaclub_implementacion_pagada = coalesce(contaclub_implementacion_pagada, false) or p_impl
  where id = p_negocio
  returning contaclub_pagado_hasta into v_hasta;
  if not found then raise exception 'Ese negocio no existe'; end if;
  return v_hasta;
end $$;

-- La llama solo el webhook de Wompi. Repetir el mismo aviso no suma otro mes.
create or replace function public.contaclub_aplicar_pago(p_referencia text, p_wompi_id text, p_estado text, p_centavos bigint, p_moneda text)
returns text language plpgsql security definer set search_path = '' as $$
declare v public.contaclub_pagos;
begin
  select * into v from public.contaclub_pagos where referencia = p_referencia and origen = 'wompi' for update;
  if not found then return 'desconocido'; end if;

  if p_estado = 'APPROVED' then
    if v.estado in ('aprobado', 'anulado') then return 'repetido'; end if;
    if p_moneda is distinct from 'COP' or p_centavos is distinct from v.monto::bigint * 100 then return 'monto_no_coincide'; end if;
    update public.contaclub_pagos set estado = 'aprobado', wompi_id = p_wompi_id, pagado_en = now() where id = v.id;
    perform public.contaclub_extender(v.negocio_id, v.plan_id, v.meses, v.incluye_implementacion);
    return 'aprobado';
  elsif p_estado = 'VOIDED' then
    -- Queda marcado en el historial; quitar el mes lo decide el Admin.
    update public.contaclub_pagos set estado = 'anulado' where id = v.id;
    return 'anulado';
  elsif p_estado in ('DECLINED', 'ERROR') and v.estado = 'pendiente' then
    update public.contaclub_pagos set estado = 'rechazado', wompi_id = p_wompi_id where id = v.id;
    return 'rechazado';
  end if;
  return 'ignorado';
end $$;

-- Botón "+1 mes" del Admin, para quien paga por transferencia.
create or replace function public.contaclub_pago_manual(p_negocio uuid)
returns date language plpgsql security definer set search_path = '' as $$
declare v_plan public.contaclub_planes; v_neg public.aliados; v_impl boolean;
begin
  if not public.contaclub_es_admin() then raise exception 'No autorizado'; end if;
  select * into v_neg from public.aliados where id = p_negocio for update;
  select * into v_plan from public.contaclub_planes where id = v_neg.contaclub_plan_id;
  if v_plan.mensualidad is null then raise exception 'Asígnale primero un plan con mensualidad fija'; end if;
  v_impl := v_neg.contaclub_pagado_hasta is null and v_neg.contaclub_implementacion_pagada is not true and coalesce(v_plan.implementacion, 0) > 0;
  insert into public.contaclub_pagos (referencia, negocio_id, plan_id, monto, incluye_implementacion, origen, estado, pagado_en)
  values ('manual-' || gen_random_uuid(), p_negocio, v_plan.id,
    v_plan.mensualidad + case when v_impl then v_plan.implementacion else 0 end, v_impl, 'manual', 'aprobado', now());
  return public.contaclub_extender(p_negocio, v_plan.id, 1, v_impl);
end $$;

-- ---------- Suspensión diaria ----------
create or replace function public.contaclub_suspender_vencidos()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  update public.aliados a set contaclub_activo = false
  from public.contaclub_planes p
  where p.id = a.contaclub_plan_id and p.mensualidad is not null
    and a.contaclub_activo is distinct from false
    and a.contaclub_pagado_hasta + 5 < public.contaclub_hoy();
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- "Calcular cobros del mes pasado" también genera la mensualidad de los
-- planes fijos. Ahora esa se paga por adelantado: sin esto quedaría cobrada
-- dos veces. Los cobros por % siguen igual, y los ya generados no se tocan.
create or replace function public.contaclub_omitir_cobro_fijo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.aliados a join public.contaclub_planes p on p.id = a.contaclub_plan_id
             where a.id = new.negocio_id and p.mensualidad is not null and a.contaclub_pagado_hasta is not null) then
    return null;
  end if;
  return new;
end $$;
drop trigger if exists contaclub_omitir_cobro_fijo on public.contaclub_cobros_mensuales;
create trigger contaclub_omitir_cobro_fijo before insert on public.contaclub_cobros_mensuales
  for each row execute function public.contaclub_omitir_cobro_fijo();

-- ---------- Permisos ----------
revoke execute on function public.contaclub_extender(uuid, uuid, integer, boolean) from public, anon, authenticated;
revoke execute on function public.contaclub_aplicar_pago(text, text, text, bigint, text) from public, anon, authenticated;
revoke execute on function public.contaclub_suspender_vencidos() from public, anon, authenticated;
revoke execute on function public.contaclub_pago_manual(uuid) from public, anon;
grant execute on function public.contaclub_aplicar_pago(text, text, text, bigint, text) to service_role;
grant execute on function public.contaclub_pago_manual(uuid) to authenticated;
grant execute on function public.contaclub_es_admin() to authenticated;

-- Todos los días a las 5:00 a. m. de Colombia (10:00 UTC).
create extension if not exists pg_cron;
select cron.schedule('contaclub-suspender-vencidos', '0 10 * * *', 'select public.contaclub_suspender_vencidos()');

commit;

-- Negocios que hoy están activos y sin fecha de vencimiento: revísalos en el
-- Admin y usa "+1 mes" en los que ya pagaron.
select a.nombre, p.nombre as plan, a.contaclub_activo
from public.aliados a left join public.contaclub_planes p on p.id = a.contaclub_plan_id
where a.contaclub_activo is distinct from false and a.contaclub_pagado_hasta is null
order by p.nombre nulls first, a.nombre;
