-- ContaClub -- estilo de la carta: reels, carrusel, vitrina o lista.
-- Correr en el Supabase de CONTACLUB. Se puede correr más de una vez.
-- Todos los negocios quedan en "reels" (lo que ya ven sus clientes) hasta
-- que elijan otro en Carta > Apariencia.
begin;

alter table public.aliados
  add column if not exists carta_estilo text not null default 'reels'
  check (carta_estilo in ('reels', 'carrusel', 'vitrina', 'lista'));

-- Las reglas de quién puede ver o cambiar cada negocio (RLS) no cambian.
grant select (carta_estilo), update (carta_estilo) on public.aliados to authenticated;

-- La carta es pública: esta función solo entrega el estilo, nada más.
create or replace function public.estilo_carta_publico(p_negocio_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select a.carta_estilo from public.aliados a where a.id = p_negocio_id
$$;
revoke all on function public.estilo_carta_publico(uuid) from public;
grant execute on function public.estilo_carta_publico(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
commit;

select carta_estilo, count(*) as negocios from public.aliados group by carta_estilo;
