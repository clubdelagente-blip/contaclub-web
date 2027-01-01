-- Tallas y colores. Un disparador viejo ya descontaba stock_cantidad: se imita acá.
create function pg_temp.ok(boolean, text) returns void language plpgsql as $$ begin if $1 is not true then raise exception 'FALLA: %', $2; end if; raise notice 'ok: %', $2; end $$;
create function pg_temp.a(n int) returns uuid language sql as $$ select ('f7000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.falla(q text, espera text, t text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then if sqlerrm not like espera then raise exception 'FALLA: % -> %', t, sqlerrm; end if; raise notice 'ok: %', t; return; end; raise exception 'FALLA: % no dio error', t; end $$;
create function public.viejo() returns trigger language plpgsql security definer as $$ begin
  update public.negocio_carta_productos p set stock_cantidad = stock_cantidad - (e->>'cantidad')::int from jsonb_array_elements(new.items) e where p.id::text = e->>'producto_id' and p.stock_activo; return new; end $$;
create trigger viejo after insert on public.negocio_carta_pedidos for each row execute function public.viejo();
create function pg_temp.q(text) returns int language sql as $$ select (v->>'n')::int from public.negocio_carta_productos, jsonb_array_elements(variantes) v where id = pg_temp.a(1) and v->>'id' = $1 $$;
create function pg_temp.suma() returns int language sql as $$ select stock_cantidad from public.negocio_carta_productos where id = pg_temp.a(1) $$;
create function pg_temp.pide(v text, n text, origen text default 'carta') returns text language sql as $$ select format('insert into public.negocio_carta_pedidos (negocio_id, items, monto_total, estado, origen) values (%L, %L, 1, ''pendiente'', %L)', pg_temp.a(1), jsonb_build_array(jsonb_build_object('producto_id', pg_temp.a(1), 'variante', v, 'cantidad', n::numeric)), origen) $$;

select set_config('prueba.uid', pg_temp.a(1)::text, false), set_config('prueba.rol', 'authenticated', false);
insert into public.aliados (id, user_id, nombre, contaclub_standalone, whatsapp) values (pg_temp.a(1), pg_temp.a(1), 'Ropa', true, '3007776655');
insert into public.negocio_carta_productos (id, negocio_id, nombre, precio, variantes) values (pg_temp.a(1), pg_temp.a(1), 'Camiseta', 50000, '[{"id":"a","talla":"S","color":"Negro","n":2},{"id":"b","talla":"M","color":"Negro","n":3},{"id":"c","talla":"M","color":"","n":1}]');
insert into public.negocio_carta_productos (id, negocio_id, nombre, precio, stock_activo, stock_cantidad) values (pg_temp.a(2), pg_temp.a(1), 'Gorra', 30000, true, 4);
select pg_temp.ok(pg_temp.suma() = 6, 'el total es la suma');
select pg_temp.falla($$update public.negocio_carta_productos set variantes = '[{"id":"a","talla":"S","n":-1}]' where id = pg_temp.a(1)$$, 'Revisa las cantidades%', 'no acepta cantidades negativas');
select pg_temp.falla($$update public.negocio_carta_productos set variantes = '[{"id":"a","talla":"S","n":1},{"id":"a","talla":"M","n":1}]' where id = pg_temp.a(1)$$, 'Revisa las cantidades%', 'ni combinaciones repetidas');
set role anon;
do $$ begin execute pg_temp.pide('a', '2'); end $$;
select pg_temp.falla(pg_temp.pide('a', '1'), 'Se acabó Camiseta (S, Negro)%', 'no vende una talla acabada');
select pg_temp.falla(pg_temp.pide('b', '4'), 'Solo quedan 3 de Camiseta (M, Negro)%', 'ni más de las que hay');
select pg_temp.falla(pg_temp.pide('z', '1'), 'Elige la talla%', 'hay que elegir talla');
select pg_temp.falla(pg_temp.pide('b', '-5'), 'Esa cantidad%', 'ni cantidades negativas');
select pg_temp.falla($$select public.contaclub_variantes_mover(pg_temp.a(1), pg_temp.a(1), 'llego', '{"a":5}', null)$$, 'permission denied%', 'el inventario no es público');
reset role;
select pg_temp.ok(pg_temp.q('a') = 0 and pg_temp.suma() = 4, 'descuenta una sola vez, aunque otro disparador descuente');
update public.negocio_carta_pedidos set estado = 'cancelado' where negocio_id = pg_temp.a(1);
select pg_temp.ok(pg_temp.q('a') = 2 and pg_temp.suma() = 6, 'al cancelar vuelve a su talla');
update public.negocio_carta_pedidos set estado = 'cancelado' where negocio_id = pg_temp.a(1);
select pg_temp.ok(pg_temp.q('a') = 2, 'cancelar dos veces no suma dos veces');
insert into public.negocio_carta_pedidos (negocio_id, items, monto_total, estado) values (pg_temp.a(1), jsonb_build_array(jsonb_build_object('producto_id', pg_temp.a(2), 'cantidad', 1)), 1, 'pendiente');
select pg_temp.ok((select stock_cantidad = 3 from public.negocio_carta_productos where id = pg_temp.a(2)), 'los productos sin tallas siguen igual');

-- Inventario
set role authenticated;
select public.contaclub_variantes_mover(pg_temp.a(1), pg_temp.a(1), 'llego', '{"a":5}', 2);
select public.contaclub_variantes_mover(pg_temp.a(1), pg_temp.a(1), 'perdida', '{"b":1}', 2);
select public.contaclub_variantes_mover(pg_temp.a(1), pg_temp.a(1), 'conteo', '{"c":9}', 2);
select pg_temp.falla($$select public.contaclub_variantes_mover(pg_temp.a(1), pg_temp.a(1), 'llego', '{"a":-5}', null)$$, 'Escribe una cantidad%', 'inventario sin negativos');
reset role;
select pg_temp.ok(pg_temp.q('a') = 7 and pg_temp.q('b') = 2 and pg_temp.q('c') = 9 and pg_temp.suma() = 18, 'mueve cada talla');
select pg_temp.ok((select count(*) = 3 and bool_or(nombre = 'Camiseta (S, Negro)' and cantidad = 5 and quedo = 7) from public.contaclub_inventario_movs where negocio_id = pg_temp.a(1)), 'y deja el movimiento');

-- Equipo
set role authenticated;
select public.contaclub_equipo_guardar(pg_temp.a(1), null, 'Ana', 'caja', '1234', true) \gset x_
select public.contaclub_equipo_ver(pg_temp.a(1))->>'codigo' as cod \gset
set role anon;
select public.contaclub_equipo_entrar(:'cod'::text, (public.contaclub_equipo_entrada(:'cod')->'personas'->0->>'id')::uuid, '1234')->>'token' as t \gset
select pg_temp.ok(jsonb_array_length((select p from jsonb_array_elements(public.contaclub_equipo_carta(:'t')->'productos') p where p->>'nombre' = 'Camiseta')->'variantes') = 3, 'el equipo ve las tallas');
select pg_temp.falla(format('select public.contaclub_equipo_pedir(%L, %L, null, null, null, null)', :'t', jsonb_build_array(jsonb_build_object('id', pg_temp.a(1), 'cantidad', 1))), 'Elige la talla%', 'el equipo debe elegir talla');
select public.contaclub_equipo_pedir(:'t', jsonb_build_array(jsonb_build_object('id', pg_temp.a(1), 'cantidad', 2, 'variante', 'b'), jsonb_build_object('id', pg_temp.a(1), 'cantidad', 1, 'variante', 'a')), null, null, null, null)->>'id' as ped \gset
reset role;
select pg_temp.ok(pg_temp.q('b') = 0 and pg_temp.q('a') = 6 and pg_temp.suma() = 15, 'la venta del equipo descuenta su talla');
select pg_temp.ok((select items->0->'modificadores' = '[{"grupo":"Talla","opcion":"M","precio_adicional":0},{"grupo":"Color","opcion":"Negro","precio_adicional":0}]' from public.negocio_carta_pedidos where id = :'ped'), 'y queda escrita en el pedido');
set role anon; select public.contaclub_equipo_estado(:'t', :'ped', 'cancelado'); reset role;
select pg_temp.ok(pg_temp.q('b') = 2 and pg_temp.q('a') = 7 and pg_temp.suma() = 18, 'y vuelve si la cancela');
drop trigger viejo on public.negocio_carta_pedidos; drop function public.viejo();
