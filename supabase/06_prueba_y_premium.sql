-- ContaClub -- prueba gratis de 7 días y plan Premium.
-- Correr en el Supabase de CONTACLUB, después de 01 a 05. Se puede repetir.
--  1. Planes: sin implementación; el Premium por % deja de venderse (quien ya
--     lo tiene sigue igual) y nace el Premium de $79.900.
--  2. Cada cuenta nueva entra de una vez, con 7 días de todo el Premium.
--  3. Premium: equipo con PIN, inventario y cierre de caja.
-- El equipo no tiene cuenta propia: entra con un PIN y todo lo que hace pasa
-- por estas funciones, que nunca le muestran las cuentas del dueño.
begin;

-- ========== 1. Planes ==========
do $$ declare r record; begin
  for r in select conname from pg_constraint where conrelid = 'public.contaclub_planes'::regclass and contype = 'c' and pg_get_constraintdef(oid) ~ '\mnivel\M' loop
    execute format('alter table public.contaclub_planes drop constraint %I', r.conname);
  end loop;
end $$;
update public.contaclub_planes set implementacion = 0 where implementacion <> 0;
do $$ begin
  if exists (select 1 from public.contaclub_planes where nivel = 3) then return; end if;
  update public.contaclub_planes set activo = false, nombre = 'Premium por ventas' where mensualidad is null;
  insert into public.contaclub_planes (nombre, implementacion, mensualidad, nivel, activo, orden, caracteristicas)
  select 'Premium', 0, 79900, 3, true, coalesce(max(orden), 0) + 1,
    E'Incluye absolutamente todo lo del Plan Pro, más:\n\nCostos: cuánto ganas con cada producto.\n\nUn usuario para cada persona de tu equipo.\n\nInventario que se descuenta con cada venta.\n\nCierre de caja diario.\n\nReporte del mes en Excel para tu contador.'
  from public.contaclub_planes;
end $$;

-- ========== 2. Prueba de 7 días ==========
alter table public.aliados add column if not exists contaclub_prueba_hasta date;

-- Último día en que la prueba abre el panel. Si ya mandó el comprobante se le
-- dan 3 días más, para que no se le cierre mientras lo revisamos.
create or replace function public.contaclub_prueba_abierta(a public.aliados) returns boolean
language sql stable set search_path = '' as $$
  select a.contaclub_prueba_hasta is not null and public.contaclub_hoy() <=
    a.contaclub_prueba_hasta + case when a.contaclub_pagado_hasta is null and a.contaclub_implementacion_comprobante_url is not null then 3 else 0 end
$$;

-- 0 = cerrada, 1 Básico, 2 Pro, 3 Premium (o en prueba).
create or replace function public.contaclub_nivel(p_negocio uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case when a.contaclub_activo is false then 0
    when a.contaclub_pagado_hasta is null and a.contaclub_prueba_hasta is not null and not public.contaclub_prueba_abierta(a) and p.mensualidad is not null then 0
    when public.contaclub_prueba_abierta(a) then 3 else coalesce(p.nivel, 2) end
  from public.aliados a left join public.contaclub_planes p on p.id = a.contaclub_plan_id where a.id = p_negocio
$$;

create or replace function public.contaclub_proteger_cobro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_plan public.contaclub_planes;
begin
  -- Servidor, tareas programadas y SQL Editor pasan; el Admin también.
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') then return new; end if;
  if public.contaclub_es_admin() then
    -- Activada a mano con la prueba ya vencida: deja de contar como prueba.
    if tg_op = 'UPDATE' and new.contaclub_activo and old.contaclub_activo is false
       and new.contaclub_pagado_hasta is null and new.contaclub_prueba_hasta < public.contaclub_hoy() then
      new.contaclub_prueba_hasta := null;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.contaclub_implementacion_pagada := old.contaclub_implementacion_pagada;
    new.contaclub_implementacion_pagada_en := old.contaclub_implementacion_pagada_en;
    new.contaclub_pagado_hasta := old.contaclub_pagado_hasta;
    new.contaclub_prueba_hasta := old.contaclub_prueba_hasta;
    new.contaclub_activo := old.contaclub_activo;
    new.contaclub_standalone := old.contaclub_standalone;
    if new.contaclub_plan_id is not distinct from old.contaclub_plan_id then return new; end if;
    -- El plan lo cambia el negocio con la cuenta inactiva, o en prueba sin pagar.
    if old.contaclub_activo is distinct from false then
      if old.contaclub_pagado_hasta is not null or old.contaclub_prueba_hasta is null
         or not exists (select 1 from public.contaclub_planes where id = new.contaclub_plan_id and activo and mensualidad is not null) then
        new.contaclub_plan_id := old.contaclub_plan_id;
      end if;
      return new;
    end if;
  else
    new.contaclub_implementacion_pagada := false;
    new.contaclub_implementacion_pagada_en := null;
    new.contaclub_pagado_hasta := null;
    new.contaclub_prueba_hasta := null;
    -- Una prueba por WhatsApp: abrir otra cuenta no da otros 7 días.
    if new.contaclub_standalone and not exists (
      select 1 from public.aliados a where a.contaclub_prueba_hasta is not null
        and length(regexp_replace(coalesce(new.whatsapp, ''), '\D', '', 'g')) >= 10
        and right(regexp_replace(coalesce(a.whatsapp, ''), '\D', '', 'g'), 10) = right(regexp_replace(new.whatsapp, '\D', '', 'g'), 10)) then
      if not exists (select 1 from public.contaclub_planes where id = new.contaclub_plan_id and activo and mensualidad is not null) then new.contaclub_plan_id := null; end if;
      new.contaclub_prueba_hasta := public.contaclub_hoy() + 7;
      new.contaclub_activo := true;
      return new;
    end if;
  end if;

  select * into v_plan from public.contaclub_planes where id = new.contaclub_plan_id and activo;
  if v_plan.id is null then
    new.contaclub_plan_id := null;
    new.contaclub_activo := false;
  elsif tg_op = 'UPDATE' and v_plan.mensualidad is null and (old.contaclub_pagado_hasta is not null or old.contaclub_prueba_hasta is not null) then
    -- Con la mensualidad o la prueba vencida no se entra gratis por un plan de %.
    new.contaclub_plan_id := old.contaclub_plan_id;
  else
    new.contaclub_activo := v_plan.mensualidad is null;
  end if;
  return new;
end $$;

-- Quien se registró y nunca pagó también recibe sus 7 días.
update public.aliados set contaclub_prueba_hasta = public.contaclub_hoy() + 7, contaclub_activo = true
where contaclub_standalone and contaclub_activo is false and contaclub_pagado_hasta is null
  and contaclub_prueba_hasta is null and contaclub_implementacion_comprobante_url is null;

-- Pagar 3, 6 o 12 meses de una vez, con descuento. Cada plan trae el suyo.
alter table public.contaclub_planes add column if not exists descuento_3 numeric not null default 5 check (descuento_3 between 0 and 90),
  add column if not exists descuento_6 numeric not null default 10 check (descuento_6 between 0 and 90),
  add column if not exists descuento_12 numeric not null default 15 check (descuento_12 between 0 and 90);
-- Lo que el negocio dijo que paga. Solo informa: lo que vale lo confirma el Admin.
alter table public.aliados add column if not exists contaclub_meses integer not null default 1 check (contaclub_meses in (1, 3, 6, 12));
alter table public.contaclub_pagos add column if not exists meses integer not null default 1;
create or replace function public.contaclub_total(p public.contaclub_planes, p_meses integer) returns integer
language sql immutable set search_path = '' as $$
  select case when p_meses = 1 then p.mensualidad::integer else (round(p.mensualidad * p_meses * (100 - case p_meses when 3 then p.descuento_3 when 6 then p.descuento_6 when 12 then p.descuento_12 else 0 end) / 10000) * 100)::integer end
$$;

-- Quien paga antes de terminar la prueba no pierde los días que le quedan.
drop function if exists public.contaclub_pago_manual(uuid);
create or replace function public.contaclub_pago_manual(p_negocio uuid, p_meses integer default 1)
returns date language plpgsql security definer set search_path = '' as $$
declare v_plan public.contaclub_planes; v_neg public.aliados; v_hasta date;
begin
  if not public.contaclub_es_admin() then raise exception 'No autorizado'; end if;
  if p_meses is null or p_meses not in (1, 3, 6, 12) then raise exception 'Elige 1, 3, 6 o 12 meses'; end if;
  select * into v_neg from public.aliados where id = p_negocio for update;
  select * into v_plan from public.contaclub_planes where id = v_neg.contaclub_plan_id;
  if v_plan.mensualidad is null then raise exception 'Asígnale primero un plan con mensualidad fija'; end if;
  insert into public.contaclub_pagos (negocio_id, plan_id, monto, incluye_implementacion, meses) values (p_negocio, v_plan.id, public.contaclub_total(v_plan, p_meses), false, p_meses);
  update public.aliados set contaclub_activo = true, contaclub_meses = p_meses,
    contaclub_pagado_hasta = (greatest(coalesce(contaclub_pagado_hasta, contaclub_prueba_hasta, public.contaclub_hoy()), public.contaclub_hoy()) + make_interval(months => p_meses))::date
  where id = p_negocio returning contaclub_pagado_hasta into v_hasta;
  return v_hasta;
end $$;
revoke execute on function public.contaclub_pago_manual(uuid, integer) from public, anon;
grant execute on function public.contaclub_pago_manual(uuid, integer) to authenticated;

create or replace function public.contaclub_suspender_vencidos()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer; v_p integer;
begin
  update public.aliados a set contaclub_activo = false
  from public.contaclub_planes p
  where p.id = a.contaclub_plan_id and p.mensualidad is not null
    and a.contaclub_activo is distinct from false
    and a.contaclub_pagado_hasta + 5 < public.contaclub_hoy();
  get diagnostics v_n = row_count;
  update public.aliados a set contaclub_activo = false
  where a.contaclub_activo is distinct from false and a.contaclub_pagado_hasta is null
    and a.contaclub_prueba_hasta is not null and not public.contaclub_prueba_abierta(a)
    and not exists (select 1 from public.contaclub_planes p where p.id = a.contaclub_plan_id and p.mensualidad is null);
  get diagnostics v_p = row_count;
  return v_n + v_p;
end $$;

-- La carta se pausa si la prueba terminó sin pago. Si ya había pagado alguna
-- vez, sigue visible aunque se atrase.
create or replace function public.contaclub_carta_activa(p_negocio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when not coalesce(a.contaclub_standalone, false) or a.contaclub_pagado_hasta is not null or a.contaclub_prueba_hasta is null then true
    else a.contaclub_activo is distinct from false and (public.contaclub_prueba_abierta(a)
      or exists (select 1 from public.contaclub_planes p where p.id = a.contaclub_plan_id and p.mensualidad is null)) end
    from public.aliados a where a.id = p_negocio), true)
$$;

-- ========== 3. Equipo ==========
create table if not exists public.contaclub_equipo_enlaces (
  negocio_id uuid primary key references public.aliados(id) on delete cascade,
  codigo text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)
);
create table if not exists public.contaclub_equipo (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.aliados(id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 40),
  rol text not null default 'pedidos' check (rol in ('pedidos', 'caja')),
  pin_hash text not null, activo boolean not null default true,
  intentos integer not null default 0, bloqueado_hasta timestamptz, ultimo_ingreso timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists contaclub_equipo_negocio_idx on public.contaclub_equipo (negocio_id);
create table if not exists public.contaclub_equipo_sesiones (
  token_hash text primary key, persona_id uuid not null references public.contaclub_equipo(id) on delete cascade, vence timestamptz not null
);
alter table public.negocio_carta_pedidos add column if not exists atendido_por text, add column if not exists cobrado_por text;

create or replace function public.contaclub_hash(t text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(t, 'UTF8')), 'hex')
$$;
create or replace function public.contaclub_exigir_dueno(p_negocio uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.aliados where id = p_negocio and user_id = auth.uid()) then raise exception 'No autorizado'; end if;
  if coalesce(public.contaclub_nivel(p_negocio), 0) < 3 then raise exception 'Esto viene en el plan Premium'; end if;
end $$;
-- Quién está pidiendo algo: el dueño (con su cuenta) o alguien del equipo (con token).
create or replace function public.contaclub_quien(p_token text, p_negocio uuid)
returns table (negocio uuid, nombre text, rol text) language plpgsql stable security definer set search_path = '' as $$
begin
  if p_token is null then
    perform public.contaclub_exigir_dueno(p_negocio);
    return query select p_negocio, 'Dueño'::text, 'dueno'::text; return;
  end if;
  return query select e.negocio_id, e.nombre, e.rol from public.contaclub_equipo_sesiones s join public.contaclub_equipo e on e.id = s.persona_id
    where s.token_hash = public.contaclub_hash(p_token) and s.vence > now() and e.activo and public.contaclub_nivel(e.negocio_id) >= 3;
  if not found then raise exception 'Tu turno terminó. Entra otra vez con tu PIN.'; end if;
end $$;

create or replace function public.contaclub_equipo_ver(p_negocio uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.contaclub_exigir_dueno(p_negocio);
  insert into public.contaclub_equipo_enlaces (negocio_id) values (p_negocio) on conflict do nothing;
  return jsonb_build_object('codigo', (select codigo from public.contaclub_equipo_enlaces where negocio_id = p_negocio),
    'personas', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'rol', rol, 'activo', activo, 'ultimo', ultimo_ingreso) order by nombre) from public.contaclub_equipo where negocio_id = p_negocio), '[]'));
end $$;
create or replace function public.contaclub_equipo_guardar(p_negocio uuid, p_id uuid, p_nombre text, p_rol text, p_pin text, p_activo boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  perform public.contaclub_exigir_dueno(p_negocio);
  if p_id is null and p_pin is null then raise exception 'Ponle un PIN de 4 números'; end if;
  if p_pin is not null and p_pin !~ '^\d{4}$' then raise exception 'El PIN son 4 números'; end if;
  if p_id is null then
    if (select count(*) from public.contaclub_equipo where negocio_id = p_negocio) >= 40 then raise exception 'Ya tienes 40 personas en el equipo'; end if;
    insert into public.contaclub_equipo (id, negocio_id, nombre, rol, pin_hash, activo) values (v_id, p_negocio, btrim(p_nombre), p_rol, public.contaclub_hash(v_id || ':' || p_pin), p_activo);
  else
    update public.contaclub_equipo set nombre = btrim(p_nombre), rol = p_rol, activo = p_activo,
      pin_hash = case when p_pin is null then pin_hash else public.contaclub_hash(v_id || ':' || p_pin) end,
      intentos = case when p_pin is null then intentos else 0 end, bloqueado_hasta = case when p_pin is null then bloqueado_hasta end
    where id = p_id and negocio_id = p_negocio;
    if not found then raise exception 'No encontramos a esa persona'; end if;
    if p_pin is not null or not p_activo then delete from public.contaclub_equipo_sesiones where persona_id = p_id; end if;
  end if;
end $$;
create or replace function public.contaclub_equipo_borrar(p_negocio uuid, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin perform public.contaclub_exigir_dueno(p_negocio); delete from public.contaclub_equipo where id = p_id and negocio_id = p_negocio; end $$;

create or replace function public.contaclub_equipo_entrada(p_codigo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', a.nombre, 'logo', a.imagen_url, 'abierto', public.contaclub_nivel(a.id) >= 3,
    'personas', case when public.contaclub_nivel(a.id) >= 3 then coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nombre', e.nombre) order by e.nombre) from public.contaclub_equipo e where e.negocio_id = a.id and e.activo), '[]') else '[]'::jsonb end)
  from public.contaclub_equipo_enlaces l join public.aliados a on a.id = l.negocio_id where l.codigo = p_codigo
$$;
-- Devuelve el error como dato: si lanzara una excepción, no quedaría contado el intento.
create or replace function public.contaclub_equipo_entrar(p_codigo text, p_persona uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.contaclub_equipo; v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  select e.* into v from public.contaclub_equipo e join public.contaclub_equipo_enlaces l on l.negocio_id = e.negocio_id where l.codigo = p_codigo and e.id = p_persona and e.activo for update of e;
  if v.id is null or coalesce(public.contaclub_nivel(v.negocio_id), 0) < 3 then return jsonb_build_object('error', 'No puedes entrar. Habla con el dueño.'); end if;
  if v.bloqueado_hasta > now() then return jsonb_build_object('error', 'Muchos intentos. Espera 15 minutos o pide un PIN nuevo.'); end if;
  if v.pin_hash <> public.contaclub_hash(v.id || ':' || coalesce(p_pin, '')) then
    update public.contaclub_equipo set intentos = case when intentos >= 4 then 0 else intentos + 1 end, bloqueado_hasta = case when intentos >= 4 then now() + interval '15 minutes' end where id = v.id;
    return jsonb_build_object('error', 'Ese PIN no es. Intenta otra vez.');
  end if;
  update public.contaclub_equipo set intentos = 0, bloqueado_hasta = null, ultimo_ingreso = now() where id = v.id;
  delete from public.contaclub_equipo_sesiones where vence < now();
  insert into public.contaclub_equipo_sesiones values (public.contaclub_hash(v_token), v.id, now() + interval '16 hours');
  return jsonb_build_object('token', v_token, 'nombre', v.nombre, 'rol', v.rol);
end $$;
create or replace function public.contaclub_equipo_salir(p_token text) returns void language sql security definer set search_path = '' as $$
  delete from public.contaclub_equipo_sesiones where token_hash = public.contaclub_hash(p_token)
$$;

-- Lo que necesita el equipo para atender. Nunca trae ingresos, gastos ni costos.
create or replace function public.contaclub_equipo_carta(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q record;
begin
  select * into q from public.contaclub_quien(p_token, null);
  return jsonb_build_object('tipo', (select carta_tipo_negocio from public.aliados where id = q.negocio),
    'productos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'precio', p.precio, 'categoria', p.categoria, 'foto', p.imagen_url, 'quedan', case when p.stock_activo then coalesce(p.stock_cantidad, 0) end) order by p.orden, p.nombre) from public.negocio_carta_productos p where p.negocio_id = q.negocio and p.disponible is not false), '[]'),
    'grupos', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'nombre', coalesce(nullif(btrim(g.pregunta), ''), g.nombre), 'unica', g.tipo = 'unica',
      'productos', coalesce((select jsonb_agg(x.producto_id) from public.negocio_carta_producto_grupos x where x.grupo_id = g.id), '[]'),
      'opciones', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nombre', o.nombre, 'precio', coalesce(o.precio_adicional, 0)) order by o.orden) from public.negocio_carta_opciones_mod o where o.grupo_id = g.id), '[]')) order by g.orden) from public.negocio_carta_grupos_mod g where g.negocio_id = q.negocio), '[]'),
    'mesas', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nombre', m.nombre) order by m.orden) from public.negocio_mesas m where m.negocio_id = q.negocio), '[]'));
end $$;
create or replace function public.contaclub_equipo_pedidos(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q record;
begin
  select * into q from public.contaclub_quien(p_token, null);
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'cliente', p.cliente_nombre, 'mesa', p.mesa_nombre, 'sesion', p.mesa_sesion_id, 'estado', p.estado, 'pagado', coalesce(p.pagado, false), 'metodo', p.metodo_pago, 'total', p.monto_total,
      'nota', p.nota, 'items', p.items, 'hora', p.created_at, 'entrega', p.tipo_entrega, 'direccion', p.domicilio_direccion, 'atendio', p.atendido_por, 'origen', p.origen) order by p.created_at)
    from public.negocio_carta_pedidos p where p.negocio_id = q.negocio and p.estado <> 'cancelado' and not (p.estado = 'entregado' and coalesce(p.pagado, false))
      and (p.created_at at time zone 'America/Bogota')::date = public.contaclub_hoy()), '[]');
end $$;

-- El precio sale siempre de la carta, no de lo que mande el celular.
create or replace function public.contaclub_equipo_pedir(p_token text, p_items jsonb, p_nota text, p_mesa uuid, p_cliente text, p_metodo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; it jsonb; pr record; v_mesa record; v_mods jsonb; v_extra numeric; v_cant integer; v_items jsonb := '[]'; v_total numeric := 0; v_sesion uuid; v_pedido uuid; v_stock jsonb := '{}'; k text;
begin
  select * into q from public.contaclub_quien(p_token, null);
  if p_metodo is not null and q.rol = 'pedidos' then raise exception 'Tu usuario no cobra. Pídeselo a la caja.'; end if;
  if p_metodo is not null and p_metodo not in ('efectivo', 'transferencia') then raise exception 'Elige cómo pagó'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Agrega al menos un producto'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_cant := (it->>'cantidad')::integer;
    select * into pr from public.negocio_carta_productos where id = (it->>'id')::uuid and negocio_id = q.negocio and disponible is not false for update;
    if pr.id is null or v_cant not between 1 and 999 then raise exception 'Un producto ya no está disponible. Actualiza la lista.'; end if;
    if pr.stock_activo then
      v_stock := jsonb_set(v_stock, array[pr.id::text], to_jsonb(coalesce((v_stock->>pr.id::text)::integer, pr.stock_cantidad, 0) - v_cant));
      if (v_stock->>pr.id::text)::integer < 0 then raise exception 'Solo quedan % de %', coalesce(pr.stock_cantidad, 0), pr.nombre; end if;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('grupo', g.nombre, 'opcion', o.nombre, 'precio_adicional', coalesce(o.precio_adicional, 0))), '[]'), coalesce(sum(o.precio_adicional), 0) into v_mods, v_extra
      from public.negocio_carta_opciones_mod o join public.negocio_carta_grupos_mod g on g.id = o.grupo_id
      where g.negocio_id = q.negocio and o.id::text in (select jsonb_array_elements_text(coalesce(it->'opciones', '[]')))
        and exists (select 1 from public.negocio_carta_producto_grupos x where x.grupo_id = g.id and x.producto_id = pr.id);
    v_items := v_items || jsonb_build_array(jsonb_build_object('producto_id', pr.id, 'nombre', pr.nombre, 'precio', pr.precio + v_extra, 'cantidad', v_cant) || case when v_mods = '[]' then '{}'::jsonb else jsonb_build_object('modificadores', v_mods) end);
    v_total := v_total + (pr.precio + v_extra) * v_cant;
  end loop;
  if p_mesa is not null then
    select id, nombre into v_mesa from public.negocio_mesas where id = p_mesa and negocio_id = q.negocio;
    if v_mesa.id is null then raise exception 'Esa mesa ya no existe'; end if;
    v_sesion := public.abrir_o_unir_sesion_mesa(p_mesa);
    insert into public.negocio_carta_pedidos (negocio_id, cliente_nombre, nota, items, monto_total, estado, origen, metodo_pago, mesa_id, mesa_sesion_id, mesa_nombre, atendido_por)
    values (q.negocio, coalesce(nullif(btrim(p_cliente), ''), v_mesa.nombre), nullif(btrim(p_nota), ''), v_items, v_total, 'pendiente', 'manual', null, p_mesa, v_sesion, v_mesa.nombre, q.nombre) returning id into v_pedido;
  else
    insert into public.negocio_carta_pedidos (negocio_id, cliente_nombre, nota, items, monto_total, estado, origen, metodo_pago, atendido_por)
    values (q.negocio, coalesce(nullif(btrim(p_cliente), ''), 'Mostrador'), nullif(btrim(p_nota), ''), v_items, v_total, 'pendiente', 'manual', null, q.nombre) returning id into v_pedido;
  end if;
  -- Se fija lo que queda (no se resta): así da igual si otro proceso ya lo descontó.
  for k in select jsonb_object_keys(v_stock) loop update public.negocio_carta_productos set stock_cantidad = (v_stock->>k)::integer where id = k::uuid; end loop;
  if p_metodo is not null then perform public.contaclub_equipo_cobrar(p_token, array[v_pedido], p_metodo); end if;
  return jsonb_build_object('id', v_pedido, 'total', v_total);
end $$;
create or replace function public.contaclub_equipo_estado(p_token text, p_pedido uuid, p_estado text) returns void
language plpgsql security definer set search_path = '' as $$
declare q record; v_stock jsonb; k text;
begin
  select * into q from public.contaclub_quien(p_token, null);
  -- Al cancelar uno hecho en el mostrador vuelven las unidades. Se fija el
  -- número (no se suma) por lo mismo que en contaclub_equipo_pedir.
  if p_estado = 'cancelado' then
    select jsonb_object_agg(pr.id, coalesce(pr.stock_cantidad, 0) + e.n) into v_stock
    from (select i->>'producto_id' as id, sum((i->>'cantidad')::integer)::integer as n from public.negocio_carta_pedidos p, jsonb_array_elements(to_jsonb(p.items)) i
      where p.id = p_pedido and p.negocio_id = q.negocio and p.origen = 'manual' and p.estado <> 'cancelado' group by 1) e
      join public.negocio_carta_productos pr on pr.id::text = e.id where pr.stock_activo;
  end if;
  if p_estado not in ('entregado', 'cancelado') then raise exception 'Estado desconocido'; end if;
  update public.negocio_carta_pedidos set estado = p_estado, atendido_por = coalesce(atendido_por, q.nombre)
  where id = p_pedido and negocio_id = q.negocio and estado <> 'cancelado' and (p_estado <> 'cancelado' or not coalesce(pagado, false));
  if not found then raise exception 'Ese pedido ya cambió. Mira la lista otra vez.'; end if;
  for k in select jsonb_object_keys(coalesce(v_stock, '{}')) loop update public.negocio_carta_productos set stock_cantidad = (v_stock->>k)::integer where id = k::uuid; end loop;
end $$;
create or replace function public.contaclub_equipo_cobrar(p_token text, p_pedidos uuid[], p_metodo text) returns void
language plpgsql security definer set search_path = '' as $$
declare q record; r record; v_n integer := 0;
begin
  select * into q from public.contaclub_quien(p_token, null);
  if q.rol = 'pedidos' then raise exception 'Tu usuario no cobra. Pídeselo a la caja.'; end if;
  if p_metodo is null or p_metodo not in ('efectivo', 'transferencia') then raise exception 'Elige cómo pagó'; end if;
  for r in update public.negocio_carta_pedidos set pagado = true, pagado_at = now(), metodo_pago = p_metodo, cobrado_por = q.nombre
    where id = any(p_pedidos) and negocio_id = q.negocio and not coalesce(pagado, false) and estado <> 'cancelado' returning * loop
    v_n := v_n + 1;
    insert into public.negocio_ingresos (negocio_id, origen, pedido_id, descripcion, items, monto, fecha)
    values (q.negocio, coalesce(nullif(r.origen, ''), 'carta'), r.id, coalesce(r.mesa_nombre || case when r.cliente_nombre is distinct from r.mesa_nombre then ' · ' || r.cliente_nombre else '' end, 'Pedido · ' || r.cliente_nombre), r.items, r.monto_total, public.contaclub_hoy());
    if r.mesa_sesion_id is not null and not exists (select 1 from public.negocio_carta_pedidos p where p.mesa_sesion_id = r.mesa_sesion_id and not coalesce(p.pagado, false) and p.estado <> 'cancelado') then
      update public.negocio_mesas_sesiones set estado = 'cerrada', cerrada_at = now() where id = r.mesa_sesion_id;
    end if;
  end loop;
  if v_n = 0 then raise exception 'Eso ya estaba cobrado'; end if;
end $$;

-- ========== 4. Caja ==========
create table if not exists public.contaclub_cajas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.aliados(id) on delete cascade,
  base integer not null default 0 check (base >= 0), abierta_en timestamptz not null default now(), abierta_por text not null,
  cerrada_en timestamptz, cerrada_por text, efectivo integer, transferencia integer, sin_metodo integer, salidas integer, esperado integer, contado integer, nota text
);
create unique index if not exists contaclub_cajas_una_abierta on public.contaclub_cajas (negocio_id) where cerrada_en is null;
create index if not exists contaclub_cajas_negocio_idx on public.contaclub_cajas (negocio_id, abierta_en desc);
create table if not exists public.contaclub_caja_salidas (
  id uuid primary key default gen_random_uuid(), caja_id uuid not null references public.contaclub_cajas(id) on delete cascade,
  monto integer not null check (monto > 0), motivo text not null check (char_length(btrim(motivo)) between 1 and 80), por text not null, en timestamptz not null default now()
);
create or replace function public.contaclub_caja_totales(c public.contaclub_cajas) returns table (efectivo integer, transferencia integer, sin_metodo integer, salidas integer, pedidos integer)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(p.monto_total) filter (where p.metodo_pago = 'efectivo'), 0)::integer, coalesce(sum(p.monto_total) filter (where p.metodo_pago = 'transferencia'), 0)::integer,
    coalesce(sum(p.monto_total) filter (where p.metodo_pago is null or p.metodo_pago not in ('efectivo', 'transferencia')), 0)::integer,
    (select coalesce(sum(s.monto), 0)::integer from public.contaclub_caja_salidas s where s.caja_id = c.id), count(p.id)::integer
  from public.negocio_carta_pedidos p where p.negocio_id = c.negocio_id and p.pagado and p.estado <> 'cancelado' and p.pagado_at >= c.abierta_en and p.pagado_at <= coalesce(c.cerrada_en, now())
$$;
-- Al equipo no se le dice cuánto debería haber: primero cuenta, después se compara.
create or replace function public.contaclub_caja_ver(p_token text, p_negocio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q record; c public.contaclub_cajas; t record; v jsonb;
begin
  select * into q from public.contaclub_quien(p_token, p_negocio);
  if q.rol = 'pedidos' then raise exception 'Tu usuario no maneja la caja'; end if;
  select * into c from public.contaclub_cajas where negocio_id = q.negocio and cerrada_en is null;
  if c.id is not null then
    v := jsonb_build_object('base', c.base, 'desde', c.abierta_en, 'por', c.abierta_por,
      'movs', coalesce((select jsonb_agg(jsonb_build_object('monto', monto, 'motivo', motivo, 'por', por, 'en', en) order by en desc) from public.contaclub_caja_salidas where caja_id = c.id), '[]'));
    if q.rol = 'dueno' then
      select * into t from public.contaclub_caja_totales(c);
      v := v || jsonb_build_object('efectivo', t.efectivo, 'transferencia', t.transferencia, 'sin_metodo', t.sin_metodo, 'salidas', t.salidas, 'pedidos', t.pedidos, 'esperado', c.base + t.efectivo - t.salidas);
    end if;
  end if;
  return jsonb_build_object('abierta', v, 'historial', case when q.rol = 'dueno' then coalesce((select jsonb_agg(to_jsonb(h) - 'negocio_id') from (select * from public.contaclub_cajas where negocio_id = q.negocio and cerrada_en is not null order by cerrada_en desc limit 60) h), '[]') else '[]'::jsonb end);
end $$;
create or replace function public.contaclub_caja_abrir(p_token text, p_negocio uuid, p_base integer) returns void
language plpgsql security definer set search_path = '' as $$
declare q record;
begin
  select * into q from public.contaclub_quien(p_token, p_negocio);
  if q.rol = 'pedidos' then raise exception 'Tu usuario no maneja la caja'; end if;
  insert into public.contaclub_cajas (negocio_id, base, abierta_por) values (q.negocio, coalesce(p_base, 0), q.nombre);
exception when unique_violation then raise exception 'La caja ya está abierta';
end $$;
create or replace function public.contaclub_caja_sacar(p_token text, p_negocio uuid, p_monto integer, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare q record; v_caja uuid;
begin
  select * into q from public.contaclub_quien(p_token, p_negocio);
  if q.rol = 'pedidos' then raise exception 'Tu usuario no maneja la caja'; end if;
  select id into v_caja from public.contaclub_cajas where negocio_id = q.negocio and cerrada_en is null;
  if v_caja is null then raise exception 'Primero abre la caja'; end if;
  insert into public.contaclub_caja_salidas (caja_id, monto, motivo, por) values (v_caja, p_monto, btrim(p_motivo), q.nombre);
end $$;
create or replace function public.contaclub_caja_cerrar(p_token text, p_negocio uuid, p_contado integer, p_nota text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; c public.contaclub_cajas; t record;
begin
  select * into q from public.contaclub_quien(p_token, p_negocio);
  if q.rol = 'pedidos' then raise exception 'Tu usuario no maneja la caja'; end if;
  if p_contado is null or p_contado < 0 then raise exception 'Escribe cuánto efectivo contaste'; end if;
  select * into c from public.contaclub_cajas where negocio_id = q.negocio and cerrada_en is null for update;
  if c.id is null then raise exception 'La caja ya estaba cerrada'; end if;
  select * into t from public.contaclub_caja_totales(c);
  update public.contaclub_cajas set cerrada_en = now(), cerrada_por = q.nombre, efectivo = t.efectivo, transferencia = t.transferencia, sin_metodo = t.sin_metodo, salidas = t.salidas,
    esperado = c.base + t.efectivo - t.salidas, contado = p_contado, nota = nullif(btrim(p_nota), '') where id = c.id returning * into c;
  return to_jsonb(c) - 'negocio_id';
end $$;

-- ========== 5. Inventario ==========
alter table public.negocio_insumos add column if not exists existencia numeric, add column if not exists aviso_en numeric;
alter table public.negocio_carta_productos add column if not exists stock_aviso integer;
create table if not exists public.contaclub_inventario_movs (
  id uuid primary key default gen_random_uuid(), negocio_id uuid not null references public.aliados(id) on delete cascade,
  nombre text not null, motivo text not null, cantidad numeric not null, quedo numeric not null, en timestamptz not null default now()
);
create index if not exists contaclub_inventario_movs_idx on public.contaclub_inventario_movs (negocio_id, en desc);
alter table public.contaclub_inventario_movs enable row level security;
revoke all on public.contaclub_inventario_movs from anon, authenticated;
grant select on public.contaclub_inventario_movs to authenticated;
drop policy if exists contaclub_inventario_movs_leer on public.contaclub_inventario_movs;
create policy contaclub_inventario_movs_leer on public.contaclub_inventario_movs for select to authenticated using (negocio_id in (select id from public.aliados where user_id = auth.uid()));

-- p_motivo: llego (suma), perdida (resta) o conteo (deja el número contado).
create or replace function public.contaclub_inventario_mover(p_negocio uuid, p_insumo boolean, p_id uuid, p_motivo text, p_cantidad numeric, p_aviso numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare v_nombre text; v_antes numeric; v_ahora numeric;
begin
  perform public.contaclub_exigir_dueno(p_negocio);
  if p_motivo not in ('llego', 'perdida', 'conteo') or p_cantidad is null or p_cantidad < 0 then raise exception 'Escribe una cantidad válida'; end if;
  if p_insumo then select nombre, existencia into v_nombre, v_antes from public.negocio_insumos where id = p_id and negocio_id = p_negocio for update;
  else select nombre, case when stock_activo then stock_cantidad end into v_nombre, v_antes from public.negocio_carta_productos where id = p_id and negocio_id = p_negocio for update; end if;
  if v_nombre is null then raise exception 'No lo encontramos. Recarga la página.'; end if;
  v_ahora := greatest(0, case p_motivo when 'llego' then coalesce(v_antes, 0) + p_cantidad when 'perdida' then coalesce(v_antes, 0) - p_cantidad else p_cantidad end);
  if p_insumo then update public.negocio_insumos set existencia = v_ahora, aviso_en = p_aviso where id = p_id;
  else v_ahora := floor(v_ahora); update public.negocio_carta_productos set stock_activo = true, stock_cantidad = v_ahora, stock_aviso = p_aviso where id = p_id; end if;
  if v_ahora is distinct from v_antes then insert into public.contaclub_inventario_movs (negocio_id, nombre, motivo, cantidad, quedo) values (p_negocio, v_nombre, p_motivo, v_ahora - coalesce(v_antes, 0), v_ahora); end if;
end $$;

-- Cada pedido descuenta los insumos de sus recetas; si se cancela, vuelven.
-- Un error acá nunca debe impedir que entre un pedido.
create or replace function public.contaclub_inventario_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_signo integer;
begin
  if tg_op = 'INSERT' then v_signo := -1;
  elsif new.estado = 'cancelado' and old.estado <> 'cancelado' then v_signo := 1;
  else return null; end if;
  if coalesce(public.contaclub_nivel(new.negocio_id), 0) < 3 or jsonb_typeof(to_jsonb(new.items)) <> 'array' then return null; end if;
  update public.negocio_insumos i set existencia = greatest(0, i.existencia + v_signo * u.total)
  from (
    select x.insumo_id, sum(x.cant) as total from (
      select r.insumo_id, r.cantidad_usada * (e->>'cantidad')::numeric as cant
      from jsonb_array_elements(to_jsonb(new.items)) e join public.negocio_carta_producto_insumos r on r.producto_id::text = e->>'producto_id' where r.insumo_id is not null
      union all
      select pi.insumo_id, r.cantidad_usada * (e->>'cantidad')::numeric * pi.cantidad_usada / nullif(rp.rendimiento_cantidad, 0)
      from jsonb_array_elements(to_jsonb(new.items)) e join public.negocio_carta_producto_insumos r on r.producto_id::text = e->>'producto_id'
        join public.negocio_recetas_primarias rp on rp.id = r.receta_primaria_id join public.negocio_recetas_primarias_insumos pi on pi.receta_primaria_id = rp.id
    ) x group by x.insumo_id) u
  where i.id = u.insumo_id and i.negocio_id = new.negocio_id and i.existencia is not null and u.total is not null;
  return null;
exception when others then raise warning 'inventario: %', sqlerrm; return null;
end $$;
drop trigger if exists contaclub_inventario_pedido on public.negocio_carta_pedidos;
create trigger contaclub_inventario_pedido after insert or update of estado on public.negocio_carta_pedidos for each row execute function public.contaclub_inventario_pedido();

-- ========== Permisos ==========
do $$ declare t text; f record; begin
  foreach t in array array['contaclub_equipo_enlaces', 'contaclub_equipo', 'contaclub_equipo_sesiones', 'contaclub_cajas', 'contaclub_caja_salidas'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  for f in select p.oid::regprocedure as firma, p.proname as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and (p.proname ~ '^contaclub_(equipo|caja|inventario)_' or p.proname in ('contaclub_prueba_abierta', 'contaclub_nivel', 'contaclub_hash', 'contaclub_exigir_dueno', 'contaclub_quien', 'contaclub_carta_activa')) loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.firma);
    if f.n in ('contaclub_equipo_ver', 'contaclub_equipo_guardar', 'contaclub_equipo_borrar', 'contaclub_inventario_mover') then execute format('grant execute on function %s to authenticated', f.firma);
    elsif f.n ~ '^contaclub_equipo_' or f.n in ('contaclub_caja_ver', 'contaclub_caja_abrir', 'contaclub_caja_sacar', 'contaclub_caja_cerrar', 'contaclub_carta_activa') then execute format('grant execute on function %s to anon, authenticated', f.firma); end if;
  end loop;
end $$;

commit;

select nombre, mensualidad, nivel, case when activo then 'a la venta' else 'no se vende' end as estado from public.contaclub_planes order by orden;
