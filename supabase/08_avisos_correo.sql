-- ContaClub -- correo automático de vencimiento.
-- Correr en el Supabase de CONTACLUB, después de 01 a 07. Se puede repetir.
--
-- Todos los días, de 9 a. m. a 12 m. (hora de Colombia), la base busca a quién le
-- toca un aviso y lo manda con Resend. El de las 9 envía; los otros tres revisan
-- cómo le fue y reintentan solo los que fallaron.
--   prueba_2  faltan 2 días de la prueba gratis (o 1, si no se pudo el día antes)
--   prueba_0  hoy termina la prueba
--   plan_5    faltan 5 días o menos para que venza el plan
--   plan_0    hoy vence el plan
-- Cada aviso sale una sola vez por fecha de vencimiento. No se le escribe a quien
-- ya mandó su comprobante ni a quien está pausado.
--
-- La clave de Resend se escribe en Admin > Ajustes. Queda cifrada en Vault y
-- nadie la puede volver a leer desde la página. Sin clave no se envía nada.
begin;

create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault;

create table if not exists public.contaclub_avisos_ajustes (
  id boolean primary key default true check (id),
  activo boolean not null default false,
  responder text,
  remitente text not null default 'ContaClub <avisos@contaclub.online>'
);
insert into public.contaclub_avisos_ajustes (id) values (true) on conflict do nothing;

create table if not exists public.contaclub_avisos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid references public.aliados(id) on delete cascade, -- null: uno de prueba
  tipo text not null, vence date not null, correo text not null,
  estado text not null default 'enviando' check (estado in ('enviando', 'enviado', 'fallo')),
  intentos integer not null default 1, peticion bigint, error text,
  creado_en timestamptz not null default now(), intento_en timestamptz not null default now(),
  unique (negocio_id, tipo, vence)
);
alter table public.contaclub_avisos_ajustes enable row level security;
alter table public.contaclub_avisos enable row level security;
revoke all on public.contaclub_avisos_ajustes, public.contaclub_avisos from anon, authenticated;

-- ---------- El texto ----------
create or replace function public.contaclub_aviso_texto(p_tipo text, p_vence date, p_negocio text, p_plan text, p_valor integer, p_meses integer)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_dias integer := p_vence - public.contaclub_hoy(); v_cuando text; v_fecha text; v_asunto text; v_titulo text; v_cuerpo text; v_boton text; v_enlace text; v_pie text; v_html text; v_n text;
  v_mes text[] := array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
begin
  v_fecha := extract(day from p_vence)::integer || ' de ' || v_mes[extract(month from p_vence)::integer];
  v_cuando := case when v_dias <= 0 then 'hoy' when v_dias = 1 then 'mañana' else 'en ' || v_dias || ' días' end;
  if p_tipo like 'prueba%' then
    v_asunto := 'Tu prueba de ContaClub termina ' || v_cuando;
    v_titulo := 'Tu prueba gratis termina ' || v_cuando;
    v_cuerpo := case when v_dias <= 0 then 'Hoy es el último día de tu prueba.' else 'Tienes todo abierto hasta el ' || v_fecha || '.' end || ' Si quieres seguir, elige tu plan y paga desde tu banco. Toma un par de minutos.';
    v_pie := 'Si no eliges un plan, tu panel y tu carta quedan en pausa. No se borra nada: cuando vuelvas, sigues donde quedaste.';
    v_boton := 'Elegir mi plan'; v_enlace := 'https://contaclub.online/empezar.html#pago';
  else
    v_asunto := 'Tu plan de ContaClub vence ' || v_cuando;
    v_titulo := 'Tu plan ' || coalesce(p_plan || ' ', '') || 'vence ' || v_cuando;
    v_cuerpo := 'Está pagado hasta el ' || v_fecha || '.' || case when p_valor > 0 then ' Renovarlo por ' || case p_meses when 1 then 'un mes' when 12 then 'un año' else p_meses || ' meses' end || ' cuesta $' || replace(to_char(p_valor, 'FM999,999,999'), ',', '.') || '.' else '' end || ' El tiempo nuevo se suma al que te queda.';
    v_pie := 'Si se te pasa la fecha, tienes 5 días más antes de que tu panel quede en pausa. No se borra nada.';
    v_boton := 'Renovar mi plan'; v_enlace := 'https://contaclub.online/pagar-implementacion.html';
  end if;
  v_n := replace(replace(replace(replace(p_negocio, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
  v_html := '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head>'
    || '<body style="margin:0;padding:0;background:#F2F5F3"><div style="display:none;max-height:0;overflow:hidden">' || replace(v_cuerpo, '"', '') || '</div>'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F5F3"><tr><td align="center" style="padding:32px 16px">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;font-family:Figtree,Helvetica,Arial,sans-serif;color:#14201B">'
    || '<tr><td style="background:#0B3D2E;border-radius:18px 18px 0 0;padding:22px 32px;color:#ffffff;font-size:20px;font-weight:700">ContaClub</td></tr>'
    || '<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:34px 32px 32px">'
    || '<p style="margin:0 0 12px;font-size:16px;line-height:1.5">Hola, ' || v_n || '.</p>'
    || '<h1 style="margin:0 0 14px;font-size:28px;line-height:1.2;font-weight:700">' || replace(replace(v_titulo, '&', '&amp;'), '<', '&lt;') || '</h1>'
    || '<p style="margin:0 0 26px;font-size:16px;line-height:1.55">' || v_cuerpo || '</p>'
    || '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#FF6A3D;border-radius:12px"><a href="' || v_enlace || '" style="display:inline-block;padding:15px 26px;font-size:16px;font-weight:700;color:#14201B;text-decoration:none">' || v_boton || '</a></td></tr></table>'
    || '<p style="margin:26px 0 0;font-size:14px;line-height:1.55;color:#4B5A52">' || v_pie || '</p></td></tr>'
    || '<tr><td style="padding:20px 32px;font-size:13px;line-height:1.5;color:#4B5A52">Te escribimos porque tienes una cuenta en contaclub.online. Si ya pagaste, no tienes que hacer nada.</td></tr>'
    || '</table></td></tr></table></body></html>';
  return jsonb_build_object('subject', v_asunto, 'html', v_html,
    'text', 'Hola, ' || p_negocio || E'.\n\n' || v_titulo || E'.\n' || v_cuerpo || E'\n\n' || v_boton || ': ' || v_enlace || E'\n\n' || v_pie || E'\n\nTe escribimos porque tienes una cuenta en contaclub.online. Si ya pagaste, no tienes que hacer nada.');
end $$;

-- ---------- A quién le toca hoy ----------
-- El comprobante trae la hora en que se subió. Si es posterior al último pago
-- aprobado, está por revisar (la misma regla del Admin).
create or replace function public.contaclub_avisos_pendientes()
returns table (negocio_id uuid, nombre text, correo text, tipo text, vence date, plan text, valor integer, meses integer)
language sql stable security definer set search_path = '' as $$
  with x as (
    select a.id, a.nombre, u.email::text as correo, p.nombre as plan,
      coalesce(a.contaclub_pagado_hasta, a.contaclub_prueba_hasta) as vence, a.contaclub_pagado_hasta is null as prueba,
      coalesce(a.contaclub_pagado_hasta, a.contaclub_prueba_hasta) - public.contaclub_hoy() as dias,
      case when p.mensualidad is not null then public.contaclub_total(p, m.meses) end as valor, m.meses
    from public.aliados a
    join auth.users u on u.id = a.user_id
    left join public.contaclub_planes p on p.id = a.contaclub_plan_id
    cross join lateral (select case when a.contaclub_meses in (1, 3, 6, 12) then a.contaclub_meses else 1 end as meses) m
    cross join lateral (select greatest((select max(g.created_at) from public.contaclub_pagos g where g.negocio_id = a.id), a.contaclub_implementacion_pagada_en) as ultimo) g
    where a.contaclub_standalone and a.contaclub_activo is distinct from false and u.email like '%_@_%'
      and (p.id is null or p.mensualidad is not null)
      and not (coalesce(a.contaclub_implementacion_comprobante_url, '') <> ''
        and (g.ultimo is null or to_timestamp(coalesce(substring(a.contaclub_implementacion_comprobante_url from '-(\d{13})-')::numeric / 1000, 0)) > g.ultimo))
  )
  select x.id, x.nombre, x.correo, t.tipo, x.vence, x.plan, x.valor, x.meses
  from x cross join lateral (select case when x.prueba then case when x.dias = 0 then 'prueba_0' when x.dias in (1, 2) then 'prueba_2' end
    else case when x.dias = 0 then 'plan_0' when x.dias between 1 and 5 then 'plan_5' end end as tipo) t
  where t.tipo is not null
$$;

-- ---------- Enviar ----------
-- La base entrega el correo y sigue; la respuesta se lee después. La
-- Idempotency-Key evita que un reintento llegue dos veces.
create or replace function public.contaclub_aviso_enviar(p_id uuid, p_correo text, p_texto jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_clave text; v_a public.contaclub_avisos_ajustes; v_p bigint;
begin
  select decrypted_secret into v_clave from vault.decrypted_secrets where name = 'contaclub_resend';
  if v_clave is null then return null; end if;
  select * into v_a from public.contaclub_avisos_ajustes;
  select net.http_post(
    url := 'https://api.resend.com/emails',
    body := p_texto || jsonb_build_object('from', v_a.remitente, 'to', jsonb_build_array(p_correo)) || case when v_a.responder is null then '{}'::jsonb else jsonb_build_object('reply_to', v_a.responder) end,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_clave, 'Idempotency-Key', 'aviso-' || p_id, 'User-Agent', 'ContaClub/1.0'),
    timeout_milliseconds := 15000) into v_p;
  return v_p;
end $$;

-- Lee las respuestas que ya llegaron.
create or replace function public.contaclub_avisos_revisar() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.contaclub_avisos a set
    estado = case when r.status_code between 200 and 299 then 'enviado' else 'fallo' end,
    error = case when r.status_code between 200 and 299 then null else left(coalesce(r.error_msg, r.status_code || ' ' || r.content, 'Sin respuesta'), 300) end
  from net._http_response r where r.id = a.peticion and a.estado = 'enviando';
  update public.contaclub_avisos set estado = 'fallo', error = 'Sin respuesta' where estado = 'enviando' and intento_en < now() - interval '50 minutes';
end $$;

create or replace function public.contaclub_avisar_vencimientos() returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; v_id uuid; v_p bigint; v_n integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('contaclub_avisos'));
  perform public.contaclub_avisos_revisar();
  if not coalesce((select activo from public.contaclub_avisos_ajustes), false)
    or not exists (select 1 from vault.decrypted_secrets where name = 'contaclub_resend') then return 0; end if;
  for r in select * from public.contaclub_avisos_pendientes() order by vence limit 90 loop
    v_id := null;
    insert into public.contaclub_avisos as a (negocio_id, tipo, vence, correo) values (r.negocio_id, r.tipo, r.vence, r.correo)
    on conflict (negocio_id, tipo, vence) do update set estado = 'enviando', correo = excluded.correo, intentos = a.intentos + 1, intento_en = now(), error = null
      where a.estado = 'fallo' and (a.intentos < 4 or a.intento_en < now() - interval '12 hours')
    returning a.id into v_id;
    continue when v_id is null; -- ya se le avisó
    v_p := public.contaclub_aviso_enviar(v_id, r.correo, public.contaclub_aviso_texto(r.tipo, r.vence, r.nombre, r.plan, r.valor, r.meses));
    update public.contaclub_avisos set peticion = v_p where id = v_id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ---------- Lo que usa el Admin ----------
create or replace function public.contaclub_avisos_ver() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_a public.contaclub_avisos_ajustes;
begin
  if not public.contaclub_es_admin() then raise exception 'No autorizado'; end if;
  perform public.contaclub_avisos_revisar();
  select * into v_a from public.contaclub_avisos_ajustes;
  return jsonb_build_object('activo', v_a.activo, 'responder', v_a.responder, 'remitente', v_a.remitente,
    'clave', exists (select 1 from vault.secrets where name = 'contaclub_resend'),
    'ultimos', coalesce((select jsonb_agg(to_jsonb(t) order by t.en desc) from (
      select a.id, n.nombre, a.correo, a.tipo, a.vence, a.estado, a.error, a.intento_en as en
      from public.contaclub_avisos a left join public.aliados n on n.id = a.negocio_id order by a.intento_en desc limit 20) t), '[]'::jsonb));
end $$;

create or replace function public.contaclub_avisos_guardar(p_activo boolean, p_responder text, p_clave text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_clave text := nullif(btrim(p_clave), ''); v_r text := nullif(lower(btrim(p_responder)), '');
begin
  if not public.contaclub_es_admin() then raise exception 'No autorizado'; end if;
  if v_clave is not null and v_clave !~ '^re_[A-Za-z0-9_]{10,}$' then raise exception 'Esa clave no parece de Resend. Empieza por re_'; end if;
  if v_r is not null and v_r !~ '^[^@\s<>,;]+@[^@\s<>,;]+\.[^@\s<>,;]+$' then raise exception 'Revisa el correo para las respuestas'; end if;
  select id into v_id from vault.secrets where name = 'contaclub_resend';
  if v_clave is not null then
    if v_id is null then perform vault.create_secret(v_clave, 'contaclub_resend', 'Correos de vencimiento'); else perform vault.update_secret(v_id, v_clave); end if;
  elsif p_activo and v_id is null then raise exception 'Primero pega la clave de Resend'; end if;
  update public.contaclub_avisos_ajustes set activo = coalesce(p_activo, false), responder = v_r where id;
end $$;

-- Un correo de muestra al propio Admin, para ver que todo quedó conectado.
create or replace function public.contaclub_avisos_probar() returns text
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := gen_random_uuid(); v_correo text; v_p bigint; v_texto jsonb;
begin
  if not public.contaclub_es_admin() then raise exception 'No autorizado'; end if;
  select email::text into v_correo from auth.users where id = auth.uid();
  if exists (select 1 from public.contaclub_avisos where negocio_id is null and creado_en > now() - interval '20 seconds') then raise exception 'Acabas de enviar uno. Espera unos segundos.'; end if;
  v_texto := public.contaclub_aviso_texto('prueba_2', public.contaclub_hoy() + 2, 'Café La Esquina', null, null, 1);
  v_p := public.contaclub_aviso_enviar(v_id, v_correo, v_texto || jsonb_build_object('subject', '[Muestra] ' || (v_texto->>'subject')));
  if v_p is null then raise exception 'Primero pega la clave de Resend y guarda'; end if;
  insert into public.contaclub_avisos (id, negocio_id, tipo, vence, correo, peticion) values (v_id, null, 'muestra', public.contaclub_hoy() + 2, v_correo, v_p);
  return v_correo;
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as firma, p.proname as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.proname ~ '^contaclub_(aviso|avisos|avisar)_' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.firma);
    if f.n in ('contaclub_avisos_ver', 'contaclub_avisos_guardar', 'contaclub_avisos_probar') then execute format('grant execute on function %s to authenticated', f.firma); end if;
  end loop;
end $$;

-- 9, 10, 11 a. m. y 12 m. de Colombia.
select cron.schedule('contaclub-avisos-correo', '0 14-17 * * *', 'select public.contaclub_avisar_vencimientos()');

commit;

select 'Correos de vencimiento' as revision, 'listo' as resultado;
