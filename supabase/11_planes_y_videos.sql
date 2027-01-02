-- ContaClub -- se quita el plan que cobra por % de ventas y los videos de los
-- productos quedan para el plan Premium.
-- Correr en el Supabase de CONTACLUB, después del 10. Se puede repetir.
--
-- En los 7 días gratis también se pueden usar videos, porque la prueba es
-- Premium. Si un negocio baja de plan, sus videos quedan guardados pero no se
-- muestran; al volver a Premium salen otra vez.
begin;

-- ========== 1. Sin plan por porcentaje ==========
-- Quien siga en ese plan pasa a Pro. Una fecha vieja (de prueba o de pago) se
-- borra: con mensualidad fija le cerraría el panel. Queda sin vencimiento hasta
-- que se le registre el primer pago en Admin. Los cobros ya hechos no se tocan.
do $$ declare v_pro uuid; begin
  if not exists (select 1 from public.contaclub_planes where mensualidad is null) then return; end if;
  select id into v_pro from public.contaclub_planes where nivel = 2 and activo and mensualidad is not null order by orden limit 1;
  if v_pro is null then raise exception 'No encontramos el plan Pro'; end if;
  update public.aliados set contaclub_plan_id = v_pro,
      contaclub_prueba_hasta = case when contaclub_prueba_hasta >= public.contaclub_hoy() then contaclub_prueba_hasta end,
      contaclub_pagado_hasta = case when contaclub_pagado_hasta >= public.contaclub_hoy() then contaclub_pagado_hasta end
   where contaclub_plan_id in (select id from public.contaclub_planes where mensualidad is null);
  delete from public.contaclub_planes where mensualidad is null;
end $$;

-- Quien paga en los 5 días de gracia conserva su día de pago: si vencía el 14 y
-- paga el 16, vuelve a vencer el 14. Más tarde, el mes cuenta desde el pago.
create or replace function public.contaclub_pago_manual(p_negocio uuid, p_meses integer default 1)
returns date language plpgsql security definer set search_path = '' as $$
declare v_plan public.contaclub_planes; v_neg public.aliados; v_hasta date; v_hoy date := public.contaclub_hoy();
begin
  if not public.contaclub_es_admin() then raise exception 'No autorizado'; end if;
  if p_meses is null or p_meses not in (1, 3, 6, 12) then raise exception 'Elige 1, 3, 6 o 12 meses'; end if;
  select * into v_neg from public.aliados where id = p_negocio for update;
  select * into v_plan from public.contaclub_planes where id = v_neg.contaclub_plan_id;
  if v_plan.mensualidad is null then raise exception 'Asígnale primero un plan'; end if;
  insert into public.contaclub_pagos (negocio_id, plan_id, monto, incluye_implementacion, meses) values (p_negocio, v_plan.id, public.contaclub_total(v_plan, p_meses), false, p_meses);
  update public.aliados set contaclub_activo = true, contaclub_meses = p_meses,
    contaclub_pagado_hasta = (case when contaclub_pagado_hasta + 5 >= v_hoy then contaclub_pagado_hasta
      else greatest(coalesce(contaclub_pagado_hasta, contaclub_prueba_hasta, v_hoy), v_hoy) end + make_interval(months => p_meses))::date
  where id = p_negocio returning contaclub_pagado_hasta into v_hasta;
  return v_hasta;
end $$;
revoke execute on function public.contaclub_pago_manual(uuid, integer) from public, anon;
grant execute on function public.contaclub_pago_manual(uuid, integer) to authenticated;

-- ========== 2. Videos ==========
-- La usan la carta (para mostrarlos) y el panel (para dejarlos subir).
create or replace function public.contaclub_videos(p_negocio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.contaclub_nivel(p_negocio), 0) >= 3
$$;
revoke execute on function public.contaclub_videos(uuid) from public;
grant execute on function public.contaclub_videos(uuid) to anon, authenticated;

-- Un producto no recibe un video nuevo sin Premium. Lo demás se edita igual.
create or replace function public.contaclub_video_premium() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') or new.video_url is null then return new; end if;
  if tg_op = 'UPDATE' and new.video_url is not distinct from old.video_url and new.negocio_id is not distinct from old.negocio_id then return new; end if;
  if not public.contaclub_videos(new.negocio_id) then raise exception 'Los videos vienen en el plan Premium'; end if;
  return new;
end $$;
revoke execute on function public.contaclub_video_premium() from public, anon, authenticated;
create or replace trigger contaclub_video_premium before insert or update on public.negocio_carta_productos for each row execute function public.contaclub_video_premium();

-- Se anuncia en la lista de lo que trae Premium.
update public.contaclub_planes set caracteristicas = rtrim(caracteristicas, E'\n ') || E'\n\nVideos en tus productos, de hasta 15 segundos.'
 where nivel = 3 and caracteristicas is not null and caracteristicas !~* 'video';

commit;
notify pgrst, 'reload schema';

select a.nombre as negocio, coalesce(p.nombre, 'Sin plan') as plan, p.mensualidad,
       case when public.contaclub_videos(a.id) then 'sí' else 'no' end as videos
  from public.aliados a left join public.contaclub_planes p on p.id = a.contaclub_plan_id
 where a.contaclub_standalone order by a.nombre;
