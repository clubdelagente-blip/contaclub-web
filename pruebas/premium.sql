-- Prueba de 7 días, equipo, caja e inventario.
create function pg_temp.ok(boolean, text) returns void language plpgsql as $$ begin if $1 is not true then raise exception 'FALLA: %', $2; end if; raise notice 'ok: %', $2; end $$;
create function pg_temp.como(uid uuid, rol text) returns void language sql as $$ select set_config('prueba.uid', coalesce(uid::text, ''), false), set_config('prueba.rol', rol, false); $$;
create function pg_temp.a(n int) returns uuid language sql as $$ select ('f0000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.neg(n int) returns public.aliados language sql as $$ select * from public.aliados where id = pg_temp.a(n) $$;
create function pg_temp.falla(q text, espera text, t text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then if sqlerrm not like espera then raise exception 'FALLA: % -> %', t, sqlerrm; end if; raise notice 'ok: %', t; return; end; raise exception 'FALLA: % no dio error', t; end $$;
select pg_temp.ok((select count(*) = 1 from public.contaclub_planes where nivel = 3 and mensualidad = 79900 and activo), 'un solo Premium de 79.900 aunque se repita');
select pg_temp.ok((select bool_and(implementacion = 0) from public.contaclub_planes where nivel = 3), 'sin implementación');
insert into public.contaclub_planes (id, nombre, mensualidad, nivel) values (pg_temp.a(8), 'Básico', 19900, 1);
insert into public.contaclub_planes (id, nombre, mensualidad, porcentaje_volumen) values (pg_temp.a(9), 'Por %', null, .003);

select pg_temp.como(pg_temp.a(1), 'authenticated');
insert into public.aliados (id, user_id, nombre, contaclub_standalone, whatsapp, contaclub_activo, contaclub_prueba_hasta) values (pg_temp.a(1), pg_temp.a(1), 'Uno', true, '300 111 2233', false, '2099-01-01');
select pg_temp.ok((pg_temp.neg(1)).contaclub_activo and (pg_temp.neg(1)).contaclub_prueba_hasta = public.contaclub_hoy() + 7 and public.contaclub_nivel(pg_temp.a(1)) = 3, 'cuenta nueva entra con 7 días de Premium');
insert into public.aliados (id, user_id, nombre, contaclub_standalone, whatsapp) values (pg_temp.a(2), pg_temp.a(2), 'Dos', true, '+57 3001112233');
select pg_temp.ok(not (pg_temp.neg(2)).contaclub_activo and (pg_temp.neg(2)).contaclub_prueba_hasta is null, 'mismo WhatsApp no repite prueba');
update public.aliados set contaclub_prueba_hasta = '2099-01-01', contaclub_plan_id = pg_temp.a(8) where id = pg_temp.a(1);
select pg_temp.ok((pg_temp.neg(1)).contaclub_prueba_hasta = public.contaclub_hoy() + 7 and (pg_temp.neg(1)).contaclub_plan_id = pg_temp.a(8) and public.contaclub_nivel(pg_temp.a(1)) = 3, 'elige plan en la prueba, sin alargarla');
update public.aliados set contaclub_plan_id = pg_temp.a(9) where id = pg_temp.a(1);
select pg_temp.ok((pg_temp.neg(1)).contaclub_plan_id = pg_temp.a(8), 'no se pasa al plan por %');
select pg_temp.ok(public.contaclub_carta_activa(pg_temp.a(1)), 'la carta se ve en la prueba');

-- Equipo
insert into public.negocio_mesas (id, negocio_id, nombre) values (pg_temp.a(1), pg_temp.a(1), 'Mesa 1');
insert into public.negocio_carta_productos (id, negocio_id, nombre, precio, stock_activo, stock_cantidad) values (pg_temp.a(1), pg_temp.a(1), 'Hamburguesa', 20000, true, 5), (pg_temp.a(2), pg_temp.a(2), 'Ajeno', 1, false, null);
insert into public.negocio_carta_grupos_mod (id, negocio_id, nombre, tipo) values (pg_temp.a(1), pg_temp.a(1), 'Extras', 'multiple');
insert into public.negocio_carta_opciones_mod (id, negocio_id, grupo_id, nombre, precio_adicional) values (pg_temp.a(1), pg_temp.a(1), pg_temp.a(1), 'Queso', 3000);
insert into public.negocio_carta_producto_grupos values (pg_temp.a(1), pg_temp.a(1), pg_temp.a(1));
insert into public.negocio_insumos (id, negocio_id, nombre, existencia) values (pg_temp.a(1), pg_temp.a(1), 'Pan', 10), (pg_temp.a(2), pg_temp.a(1), 'Tomate', 1000), (pg_temp.a(3), pg_temp.a(1), 'Sin contar', null);
insert into public.negocio_recetas_primarias values (pg_temp.a(1), pg_temp.a(1), 500); insert into public.negocio_recetas_primarias_insumos values (pg_temp.a(1), pg_temp.a(2), 400);
insert into public.negocio_carta_producto_insumos values (pg_temp.a(1), pg_temp.a(1), pg_temp.a(1), null, 1), (pg_temp.a(1), pg_temp.a(1), null, pg_temp.a(1), 50), (pg_temp.a(1), pg_temp.a(1), pg_temp.a(3), null, 1);
select public.contaclub_equipo_guardar(pg_temp.a(1), null, 'Ana', 'pedidos', '1234', true); select public.contaclub_equipo_guardar(pg_temp.a(1), null, 'Beto', 'caja', '5678', true);
select pg_temp.falla($$select public.contaclub_equipo_guardar(pg_temp.a(1), null, 'X', 'caja', '12', true)$$, 'El PIN son%', 'PIN de 4 números');
select pg_temp.falla($$select public.contaclub_equipo_ver(pg_temp.a(2))$$, 'No autorizado', 'nadie ve el equipo de otro');
select public.contaclub_equipo_ver(pg_temp.a(1))->>'codigo' as cod \gset
select pg_temp.como(null, 'anon');
set role anon;
select pg_temp.falla('select * from public.contaclub_equipo', 'permission denied%', 'el público no lee el equipo');
select pg_temp.falla('select public.contaclub_nivel(pg_temp.a(1))', 'permission denied%', 'funciones internas cerradas');
select public.contaclub_equipo_entrada(:'cod')->'personas'->0->>'id' as ana, public.contaclub_equipo_entrada(:'cod')->'personas'->1->>'id' as beto \gset
select public.contaclub_equipo_entrar(:'cod', :'ana', '1234')->>'token' as ta \gset
select public.contaclub_equipo_entrar(:'cod', :'beto', '5678')->>'token' as tb \gset
select pg_temp.ok(:'ta' <> '' and public.contaclub_equipo_entrar('otro', :'ana', '1234') ? 'error', 'entra con PIN y con su enlace');
select public.contaclub_equipo_pedir(:'ta', jsonb_build_array(jsonb_build_object('id', pg_temp.a(1), 'cantidad', 2, 'precio', 1, 'opciones', jsonb_build_array(pg_temp.a(1)))), 'sin sal', pg_temp.a(1), '', null)->>'id' as ped \gset
select pg_temp.ok((public.contaclub_equipo_pedidos(:'ta')->0->>'total')::numeric = 46000 and public.contaclub_equipo_pedidos(:'ta')->0->>'atendio' = 'Ana', 'el precio lo pone la carta');
select pg_temp.falla(format('select public.contaclub_equipo_pedir(%L, %L, null, null, null, null)', :'ta', jsonb_build_array(jsonb_build_object('id', pg_temp.a(2), 'cantidad', 1))), 'Un producto ya no%', 'no vende productos de otro');
select pg_temp.falla(format('select public.contaclub_equipo_pedir(%L, %L, null, null, null, null)', :'ta', jsonb_build_array(jsonb_build_object('id', pg_temp.a(1), 'cantidad', 4))), 'Solo quedan 3%', 'respeta lo que queda');
select pg_temp.falla(format('select public.contaclub_equipo_cobrar(%L, %L, %L)', :'ta', array[:'ped'::uuid], 'efectivo'), 'Tu usuario no cobra%', 'quien toma pedidos no cobra');
select pg_temp.falla(format('select public.contaclub_caja_ver(%L, null)', :'ta'), 'Tu usuario no maneja%', 'ni ve la caja');
select public.contaclub_caja_abrir(:'tb', null, 50000); select pg_temp.falla(format('select public.contaclub_caja_abrir(%L, null, 0)', :'tb'), 'La caja ya%', 'una caja a la vez');
select public.contaclub_equipo_cobrar(:'tb', array[:'ped'::uuid], 'efectivo');
select pg_temp.falla(format('select public.contaclub_equipo_cobrar(%L, %L, %L)', :'tb', array[:'ped'::uuid], 'efectivo'), 'Eso ya estaba%', 'no cobra dos veces');
select public.contaclub_equipo_pedir(:'tb', jsonb_build_array(jsonb_build_object('id', pg_temp.a(1), 'cantidad', 1)), null, null, null, 'transferencia')->>'id' as ped2 \gset
select public.contaclub_caja_sacar(:'tb', null, 10000, 'Hielo');
select pg_temp.ok(not (public.contaclub_caja_ver(:'tb', null)->'abierta' ? 'esperado'), 'el cajero cuenta a ciegas');
select pg_temp.falla(format('select public.contaclub_caja_ver(null, %L)', pg_temp.a(1)), 'No autorizado', 'sin sesión no hay caja');
select public.contaclub_equipo_pedir(:'ta', jsonb_build_array(jsonb_build_object('id', pg_temp.a(1), 'cantidad', 2)), null, null, 'Error', null)->>'id' as ped3 \gset
select public.contaclub_equipo_estado(:'ta', :'ped3', 'cancelado');
reset role;
select pg_temp.como(pg_temp.a(1), 'authenticated');
select pg_temp.ok((select stock_cantidad = 2 from public.negocio_carta_productos where id = pg_temp.a(1)), 'descuenta productos');
select pg_temp.ok((select array_agg(existencia order by id) = array[7, 880, null]::numeric[] from public.negocio_insumos where negocio_id = pg_temp.a(1)), 'descuenta insumos y recetas primarias');
select pg_temp.ok((select count(*) = 2 and sum(monto) = 66000 from public.negocio_ingresos where negocio_id = pg_temp.a(1)) and (select estado = 'cerrada' from public.negocio_mesas_sesiones limit 1), 'las ventas quedan en las cuentas y la mesa se cierra');
select pg_temp.ok((public.contaclub_caja_ver(null, pg_temp.a(1))->'abierta'->>'esperado')::int = 86000, 'el dueño ve cuánto debe haber');
select pg_temp.ok((c->>'esperado')::int = 86000 and (c->>'transferencia')::int = 20000 and (c->>'contado')::int = 85000, 'cierre de caja') from public.contaclub_caja_cerrar(:'tb', null, 85000, 'faltó') c;
update public.negocio_carta_pedidos set estado = 'cancelado' where id = :'ped2';
select pg_temp.ok((select existencia = 8 from public.negocio_insumos where id = pg_temp.a(1)), 'cancelar devuelve insumos');
select public.contaclub_inventario_mover(pg_temp.a(1), true, pg_temp.a(1), 'llego', 20, 5); select public.contaclub_inventario_mover(pg_temp.a(1), false, pg_temp.a(1), 'conteo', 9, 2);
select pg_temp.ok((select existencia = 28 and aviso_en = 5 from public.negocio_insumos where id = pg_temp.a(1)) and (select stock_cantidad = 9 from public.negocio_carta_productos where id = pg_temp.a(1)) and (select count(*) = 2 from public.contaclub_inventario_movs), 'entradas y conteos');
select public.contaclub_equipo_entrar(:'cod', :'ana', '0000') from generate_series(1, 5);
select pg_temp.ok(public.contaclub_equipo_entrar(:'cod', :'ana', '1234')->>'error' like 'Muchos%', 'se bloquea tras 5 intentos');
select public.contaclub_equipo_guardar(pg_temp.a(1), :'ana', 'Ana', 'pedidos', '4321', true);
select pg_temp.ok(public.contaclub_equipo_entrar(:'cod', :'ana', '4321') ? 'token', 'PIN nuevo desbloquea');
select pg_temp.falla(format('select public.contaclub_equipo_pedidos(%L)', :'ta'), 'Tu turno%', 'y cierra el turno anterior');

-- Fin de la prueba
select pg_temp.como(null, '');
update public.aliados set contaclub_prueba_hasta = public.contaclub_hoy() where id = pg_temp.a(1);
select public.contaclub_suspender_vencidos(); select pg_temp.ok((pg_temp.neg(1)).contaclub_activo, 'el último día todavía entra');
update public.aliados set contaclub_prueba_hasta = public.contaclub_hoy() - 1, contaclub_implementacion_comprobante_url = 'x' where id = pg_temp.a(1);
select public.contaclub_suspender_vencidos(); select pg_temp.ok((pg_temp.neg(1)).contaclub_activo and public.contaclub_carta_activa(pg_temp.a(1)), 'con comprobante espera la revisión');
update public.aliados set contaclub_implementacion_comprobante_url = null where id = pg_temp.a(1);
select pg_temp.ok(not public.contaclub_carta_activa(pg_temp.a(1)) and public.contaclub_nivel(pg_temp.a(1)) = 0, 'terminada sin pagar: carta y Premium en pausa');
select public.contaclub_suspender_vencidos(); select pg_temp.ok(not (pg_temp.neg(1)).contaclub_activo, 'y se suspende');
select pg_temp.falla(format('select public.contaclub_equipo_pedidos(%L)', :'tb'), 'Tu turno%', 'el equipo tampoco entra');
select pg_temp.como('c0000000-0000-0000-0000-000000000001', 'authenticated');
update public.aliados set contaclub_prueba_hasta = public.contaclub_hoy() + 3, contaclub_activo = true where id = pg_temp.a(1);
select pg_temp.ok((pg_temp.neg(1)).contaclub_prueba_hasta = public.contaclub_hoy() + 3, 'el Admin alarga la prueba');
select public.contaclub_pago_manual(pg_temp.a(1));
select pg_temp.ok((pg_temp.neg(1)).contaclub_pagado_hasta = (public.contaclub_hoy() + 3 + interval '1 month')::date and (select monto = 19900 from public.contaclub_pagos where negocio_id = pg_temp.a(1)), 'pagar antes no pierde días de prueba');
select public.contaclub_pago_manual(pg_temp.a(1), 12);
select pg_temp.ok((pg_temp.neg(1)).contaclub_pagado_hasta = (public.contaclub_hoy() + 3 + interval '1 month' + interval '12 months')::date and (select monto = 203000 from public.contaclub_pagos where negocio_id = pg_temp.a(1) and meses = 12), 'un año con 15% menos');
select pg_temp.ok((select public.contaclub_total(p, 3) = 227700 and public.contaclub_total(p, 6) = 431500 from public.contaclub_planes p where nivel = 3), '3 y 6 meses con descuento');
select pg_temp.falla($$select public.contaclub_pago_manual(pg_temp.a(1), 2)$$, 'Elige 1, 3%', 'solo 1, 3, 6 o 12');
select pg_temp.como(pg_temp.a(1), 'authenticated'); select pg_temp.falla($$select public.contaclub_pago_manual(pg_temp.a(1), 12)$$, 'No autorizado', 'el negocio no se aprueba solo');
select pg_temp.como(null, ''); update public.aliados set contaclub_prueba_hasta = public.contaclub_hoy() - 1 where id = pg_temp.a(1);
select pg_temp.ok(public.contaclub_nivel(pg_temp.a(1)) = 1, 'después queda con su plan');
select pg_temp.como('c0000000-0000-0000-0000-000000000001', 'authenticated');
update public.aliados set contaclub_activo = true where id = pg_temp.a(2); select pg_temp.ok((pg_temp.neg(2)).contaclub_activo, 'el Admin activa a mano');
