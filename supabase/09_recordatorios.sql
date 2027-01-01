-- ContaClub -- recordatorios del Admin a las cuentas.
-- Correr en el Supabase de CONTACLUB, después de 01 a 07. Se puede repetir.
--
-- Guarda cada recordatorio que se manda al panel de un negocio (y si lo vio), y
-- cada vez que se le abre el chat de WhatsApp. Sin este SQL todo lo demás sigue
-- igual; solo no aparecen los recordatorios.
begin;

create table if not exists public.contaclub_recordatorios (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.aliados(id) on delete cascade,
  canal text not null default 'panel' check (canal in ('panel', 'whatsapp')),
  mensaje text not null check (char_length(mensaje) between 1 and 600),
  vence date, -- la fecha por la que se le escribió
  creado_en timestamptz not null default now(),
  visto_en timestamptz, cerrado_en timestamptz
);
create index if not exists contaclub_recordatorios_negocio on public.contaclub_recordatorios (negocio_id, creado_en desc);

alter table public.contaclub_recordatorios enable row level security;
revoke all on public.contaclub_recordatorios from anon, authenticated;
grant select, insert, delete on public.contaclub_recordatorios to authenticated;

drop policy if exists "admin maneja recordatorios" on public.contaclub_recordatorios;
create policy "admin maneja recordatorios" on public.contaclub_recordatorios for all to authenticated
  using (public.contaclub_es_admin()) with check (public.contaclub_es_admin());
-- El negocio solo lee los suyos, y solo los de su panel.
drop policy if exists "negocio lee sus recordatorios" on public.contaclub_recordatorios;
create policy "negocio lee sus recordatorios" on public.contaclub_recordatorios for select to authenticated
  using (canal = 'panel' and exists (select 1 from public.aliados a where a.id = negocio_id and a.user_id = auth.uid()));

-- El negocio lo abrió (visto) o tocó "Entendido" (cerrado). No puede cambiar nada más.
create or replace function public.contaclub_recordatorio_visto(p_id uuid, p_cerrar boolean default false) returns void
language sql security definer set search_path = '' as $$
  update public.contaclub_recordatorios r set visto_en = coalesce(r.visto_en, now()),
    cerrado_en = case when p_cerrar then coalesce(r.cerrado_en, now()) else r.cerrado_en end
  from public.contaclub_recordatorios x join public.aliados a on a.id = x.negocio_id
  where x.id = p_id and a.user_id = auth.uid() and r.negocio_id = x.negocio_id and r.canal = 'panel'
    and (r.id = x.id or (p_cerrar and r.creado_en <= x.creado_en)) -- al cerrar uno, se van los anteriores
$$;
revoke execute on function public.contaclub_recordatorio_visto(uuid, boolean) from public, anon;
grant execute on function public.contaclub_recordatorio_visto(uuid, boolean) to authenticated;

commit;

select 'Recordatorios' as revision, 'listo' as resultado;
