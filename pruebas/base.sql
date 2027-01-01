-- Lo mínimo de Supabase que necesita la migración para probarse en local.
create role anon; create role authenticated; create role service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create schema auth; grant usage on schema auth to public;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('prueba.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_setting('prueba.rol', true) $$;
create table auth.users (id uuid primary key, created_at timestamptz, email text, last_sign_in_at timestamptz);
create schema cron; create function cron.schedule(text, text, text) returns bigint language sql as $$ select 1::bigint $$;
create table public.perfiles (id uuid primary key, rol text);
create table public.contaclub_planes (id uuid primary key default gen_random_uuid(), nombre text, nivel int default 2, caracteristicas text, mensualidad numeric, implementacion numeric, porcentaje_volumen numeric, orden int, activo boolean default true);
create table public.contaclub_config (id boolean primary key);
create table public.aliados (id uuid primary key, user_id uuid, nombre text, contaclub_plan_id uuid, contaclub_activo boolean,
  contaclub_implementacion_pagada boolean, contaclub_implementacion_pagada_en timestamptz,
  contaclub_implementacion_comprobante_url text, contaclub_standalone boolean, whatsapp text, imagen_url text, carta_tipo_negocio text);
create table public.contaclub_cobros_mensuales (id uuid default gen_random_uuid(), negocio_id uuid, mes date, facturacion_total numeric, monto_cobro numeric, estado text default 'pendiente', unique (negocio_id, mes));
create table public.negocio_carta_productos (id uuid primary key default gen_random_uuid(), negocio_id uuid, nombre text, precio numeric, categoria text, imagen_url text, disponible boolean default true, orden int, stock_activo boolean default false, stock_cantidad int);
create table public.negocio_carta_grupos_mod (id uuid primary key default gen_random_uuid(), negocio_id uuid, nombre text, tipo text, pregunta text, orden int);
create table public.negocio_carta_opciones_mod (id uuid primary key default gen_random_uuid(), negocio_id uuid, grupo_id uuid, nombre text, precio_adicional numeric, orden int);
create table public.negocio_carta_producto_grupos (negocio_id uuid, producto_id uuid, grupo_id uuid);
create table public.negocio_mesas (id uuid primary key default gen_random_uuid(), negocio_id uuid, nombre text, orden int);
create table public.negocio_mesas_sesiones (id uuid primary key default gen_random_uuid(), mesa_id uuid, estado text default 'abierta', cerrada_at timestamptz);
create function public.abrir_o_unir_sesion_mesa(p_mesa_id uuid) returns uuid language plpgsql security definer as $$ declare v uuid; begin
  select id into v from public.negocio_mesas_sesiones where mesa_id = p_mesa_id and estado = 'abierta'; if v is null then insert into public.negocio_mesas_sesiones (mesa_id) values (p_mesa_id) returning id into v; end if; return v; end $$;
create table public.negocio_carta_pedidos (id uuid primary key default gen_random_uuid(), negocio_id uuid, cliente_nombre text, cliente_whatsapp text, nota text, items jsonb, monto_total numeric, estado text, origen text default 'carta',
  pagado boolean default false, pagado_at timestamptz, metodo_pago text, mesa_id uuid, mesa_sesion_id uuid, mesa_nombre text, tipo_entrega text, domicilio_direccion text, created_at timestamptz default now());
create table public.negocio_ingresos (id uuid primary key default gen_random_uuid(), negocio_id uuid, origen text, pedido_id uuid, descripcion text, items jsonb, monto numeric, fecha date);
create table public.negocio_insumos (id uuid primary key default gen_random_uuid(), negocio_id uuid, nombre text);
create table public.negocio_carta_producto_insumos (negocio_id uuid, producto_id uuid, insumo_id uuid, receta_primaria_id uuid, cantidad_usada numeric);
create table public.negocio_recetas_primarias (id uuid primary key default gen_random_uuid(), negocio_id uuid, rendimiento_cantidad numeric);
create table public.negocio_recetas_primarias_insumos (receta_primaria_id uuid, insumo_id uuid, cantidad_usada numeric);
-- pg_net y Vault, de mentiras.
create schema net; create table net.pedidas (id bigint generated always as identity primary key, url text, body jsonb, headers jsonb);
create table net._http_response (id bigint, status_code integer, content text, error_msg text);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds integer default 5000) returns bigint language sql as $$ insert into net.pedidas (url, body, headers) values ($1, $2, $4) returning id $$;
create schema vault; create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text, description text);
create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(new_secret text, new_name text, new_description text) returns uuid language sql as $$ insert into vault.secrets (secret, name, description) values ($1, $2, $3) returning id $$;
create function vault.update_secret(secret_id uuid, new_secret text) returns void language sql as $$ update vault.secrets set secret = $2 where id = $1 $$;
