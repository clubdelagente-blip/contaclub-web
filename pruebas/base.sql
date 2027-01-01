-- Lo mínimo de Supabase que necesita la migración para probarse en local.
create role anon; create role authenticated; create role service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create schema auth; grant usage on schema auth to public;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('prueba.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_setting('prueba.rol', true) $$;
create table auth.users (id uuid primary key, created_at timestamptz);
create schema cron; create function cron.schedule(text, text, text) returns bigint language sql as $$ select 1::bigint $$;
create table public.perfiles (id uuid primary key, rol text);
create table public.contaclub_planes (id uuid primary key, nombre text, mensualidad numeric, implementacion numeric, porcentaje_volumen numeric, orden int, activo boolean default true);
create table public.contaclub_config (id boolean primary key);
create table public.aliados (id uuid primary key, user_id uuid, nombre text, contaclub_plan_id uuid, contaclub_activo boolean,
  contaclub_implementacion_pagada boolean, contaclub_implementacion_pagada_en timestamptz);
create table public.contaclub_cobros_mensuales (id uuid default gen_random_uuid(), negocio_id uuid, mes date, facturacion_total numeric, monto_cobro numeric, estado text default 'pendiente', unique (negocio_id, mes));
