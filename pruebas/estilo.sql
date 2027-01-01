-- Estilo de la carta: el público lo lee con la función; los valores raros no entran.
do $$ begin
  if (select count(*) from public.aliados where carta_estilo <> 'reels') <> 0 then raise exception 'FALLA: alguien cambió de estilo solo'; end if;
  begin update public.aliados set carta_estilo = 'otro'; raise exception 'FALLA: aceptó un estilo que no existe';
  exception when check_violation then null; end;
end $$;
insert into public.aliados (id, nombre, carta_estilo) values ('e5000000-0000-0000-0000-000000000001', 'Ropa', 'vitrina');
set role anon;
do $$ begin
  if public.estilo_carta_publico('e5000000-0000-0000-0000-000000000001') <> 'vitrina' then raise exception 'FALLA: la carta pública no lee el estilo'; end if;
  if public.estilo_carta_publico(gen_random_uuid()) is not null then raise exception 'FALLA: negocio inexistente'; end if;
  raise notice 'ok: estilo de la carta';
end $$;
reset role;
