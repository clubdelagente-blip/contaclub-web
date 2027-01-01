-- ContaClub -- tallas y colores.
-- Correr en el Supabase de CONTACLUB, después del 06. Se puede repetir.
-- Si algún día se vuelve a correr el 06, hay que correr este otra vez.
--
-- Cada producto puede tener variantes: [{id, talla, color, n}]. "n" es cuántas
-- quedan. stock_cantidad siempre es la suma, así todo lo que ya la usaba sigue
-- igual. Las unidades se validan y se descuentan acá, al entrar el pedido: da lo
-- mismo si llega de la carta, del panel o del equipo, y dos personas no pueden
-- llevarse la última.
begin;

alter table public.negocio_carta_productos add column if not exists variantes jsonb;

-- Lo que se ve en el pedido: [{grupo: Talla, opcion: M}, {grupo: Color, opcion: Negro}].
create or replace function public.contaclub_variante_texto(v jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when coalesce(v->>'talla', '') = '' then '[]'::jsonb else jsonb_build_array(jsonb_build_object('grupo', 'Talla', 'opcion', v->>'talla', 'precio_adicional', 0)) end
      || case when coalesce(v->>'color', '') = '' then '[]'::jsonb else jsonb_build_array(jsonb_build_object('grupo', 'Color', 'opcion', v->>'color', 'precio_adicional', 0)) end
$$;
create or replace function public.contaclub_variante_nombre(p_producto text, v jsonb) returns text language sql immutable set search_path = '' as $$
  select p_producto || ' (' || concat_ws(', ', nullif(v->>'talla', ''), nullif(v->>'color', '')) || ')'
$$;

-- stock_cantidad es la suma de las variantes, la cambie quien la cambie.
create or replace function public.contaclub_variantes_total() returns trigger
language plpgsql set search_path = '' as $$
begin
  if jsonb_typeof(new.variantes) is distinct from 'array' or jsonb_array_length(new.variantes) = 0 then new.variantes := null; return new; end if;
  if jsonb_array_length(new.variantes) > 200 then raise exception 'Son demasiadas combinaciones de talla y color'; end if;
  if exists (select 1 from jsonb_array_elements(new.variantes) v where coalesce(v->>'id', '') = '' or coalesce(v->>'n', '') !~ '^[0-9]{1,6}$' or coalesce(v->>'talla', '') || coalesce(v->>'color', '') = '')
    or (select count(*) <> count(distinct v->>'id') from jsonb_array_elements(new.variantes) v) then raise exception 'Revisa las cantidades de cada talla y color'; end if;
  new.stock_activo := true;
  new.stock_cantidad := (select sum((v->>'n')::integer) from jsonb_array_elements(new.variantes) v);
  return new;
end $$;
drop trigger if exists contaclub_variantes_total on public.negocio_carta_productos;
create trigger contaclub_variantes_total before insert or update on public.negocio_carta_productos for each row execute function public.contaclub_variantes_total();

-- Al entrar un pedido se descuentan. Si se cancela, vuelven.
create or replace function public.contaclub_variantes_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; p record; v_i integer; v_n integer; v jsonb; v_entra boolean := tg_op = 'INSERT';
begin
  if jsonb_typeof(to_jsonb(new.items)) is distinct from 'array' then return new; end if;
  if v_entra then if new.estado = 'cancelado' then return new; end if;
  elsif (new.estado = 'cancelado') = (old.estado = 'cancelado') then return new; end if;
  for r in select e->>'producto_id' as producto, e->>'variante' as variante, sum((e->>'cantidad')::numeric) as n, min((e->>'cantidad')::numeric) as menor
    from jsonb_array_elements(to_jsonb(new.items)) e group by 1, 2 order by 1, 2
  loop
    select id, nombre, variantes into p from public.negocio_carta_productos where id::text = r.producto and negocio_id = new.negocio_id for update;
    continue when p.id is null or p.variantes is null;
    v := null;
    select x.v, x.i - 1 into v, v_i from jsonb_array_elements(p.variantes) with ordinality x(v, i) where x.v->>'id' = r.variante;
    if v is null then
      if v_entra then raise exception 'Elige la talla o el color de %', p.nombre; end if;
      continue; -- esa combinación ya no existe: no hay a dónde devolverla
    end if;
    if v_entra and (r.menor < 1 or r.n <> floor(r.n)) then raise exception 'Esa cantidad no es válida'; end if;
    v_n := (v->>'n')::integer;
    if v_entra and v_n < r.n then
      raise exception '%', case when v_n = 0 then 'Se acabó ' else 'Solo ' || case when v_n = 1 then 'queda 1' else 'quedan ' || v_n end || ' de ' end || public.contaclub_variante_nombre(p.nombre, v);
    end if;
    v_n := greatest(0, v_n + case when new.estado = 'cancelado' then 1 else -1 end * r.n::integer);
    update public.negocio_carta_productos set variantes = jsonb_set(p.variantes, array[v_i::text, 'n'], to_jsonb(v_n)) where id = p.id;
  end loop;
  return new;
end $$;
drop trigger if exists contaclub_variantes_entra on public.negocio_carta_pedidos;
create trigger contaclub_variantes_entra before insert on public.negocio_carta_pedidos for each row execute function public.contaclub_variantes_pedido();
drop trigger if exists contaclub_variantes_cambia on public.negocio_carta_pedidos;
create trigger contaclub_variantes_cambia after update of estado on public.negocio_carta_pedidos for each row execute function public.contaclub_variantes_pedido();

-- Inventario: llegó, se perdió o se contó. p_cantidades es {id de la variante: cantidad}.
create or replace function public.contaclub_variantes_mover(p_negocio uuid, p_id uuid, p_motivo text, p_cantidades jsonb, p_aviso integer) returns void
language plpgsql security definer set search_path = '' as $$
declare p record; v jsonb; v_nuevas jsonb := '[]'; v_antes integer; v_ahora integer; c text;
begin
  perform public.contaclub_exigir_dueno(p_negocio);
  if p_motivo not in ('llego', 'perdida', 'conteo') or p_motivo is null or jsonb_typeof(p_cantidades) is distinct from 'object' or p_aviso < 0 then raise exception 'Escribe una cantidad válida'; end if;
  select id, nombre, variantes into p from public.negocio_carta_productos where id = p_id and negocio_id = p_negocio for update;
  if p.id is null or p.variantes is null then raise exception 'No lo encontramos. Recarga la página.'; end if;
  for v in select * from jsonb_array_elements(p.variantes) loop
    c := p_cantidades->>(v->>'id'); v_antes := (v->>'n')::integer; v_ahora := v_antes;
    if c is not null then
      if c !~ '^[0-9]{1,6}$' then raise exception 'Escribe una cantidad válida'; end if;
      v_ahora := greatest(0, case p_motivo when 'llego' then v_antes + c::integer when 'perdida' then v_antes - c::integer else c::integer end);
    end if;
    if v_ahora <> v_antes then insert into public.contaclub_inventario_movs (negocio_id, nombre, motivo, cantidad, quedo) values (p_negocio, public.contaclub_variante_nombre(p.nombre, v), p_motivo, v_ahora - v_antes, v_ahora); end if;
    v_nuevas := v_nuevas || jsonb_build_array(jsonb_set(v, '{n}', to_jsonb(v_ahora)));
  end loop;
  update public.negocio_carta_productos set variantes = v_nuevas, stock_aviso = p_aviso where id = p.id;
end $$;

-- El equipo: ve las tallas y las elige al pedir. Lo demás es igual al 06.
create or replace function public.contaclub_equipo_carta(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q record;
begin
  select * into q from public.contaclub_quien(p_token, null);
  return jsonb_build_object('tipo', (select carta_tipo_negocio from public.aliados where id = q.negocio),
    'productos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'precio', p.precio, 'categoria', p.categoria, 'foto', p.imagen_url, 'variantes', p.variantes, 'quedan', case when p.stock_activo then coalesce(p.stock_cantidad, 0) end) order by p.orden, p.nombre) from public.negocio_carta_productos p where p.negocio_id = q.negocio and p.disponible is not false), '[]'),
    'grupos', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'nombre', coalesce(nullif(btrim(g.pregunta), ''), g.nombre), 'unica', g.tipo = 'unica',
      'productos', coalesce((select jsonb_agg(x.producto_id) from public.negocio_carta_producto_grupos x where x.grupo_id = g.id), '[]'),
      'opciones', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nombre', o.nombre, 'precio', coalesce(o.precio_adicional, 0)) order by o.orden) from public.negocio_carta_opciones_mod o where o.grupo_id = g.id), '[]')) order by g.orden) from public.negocio_carta_grupos_mod g where g.negocio_id = q.negocio), '[]'),
    'mesas', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nombre', m.nombre) order by m.orden) from public.negocio_mesas m where m.negocio_id = q.negocio), '[]'));
end $$;
create or replace function public.contaclub_equipo_pedir(p_token text, p_items jsonb, p_nota text, p_mesa uuid, p_cliente text, p_metodo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; it jsonb; pr record; v_mesa record; v_mods jsonb; v_extra numeric; v_cant integer; v_items jsonb := '[]'; v_total numeric := 0; v_sesion uuid; v_pedido uuid; v_stock jsonb := '{}'; k text; v_var jsonb;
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
    v_var := null;
    if pr.variantes is not null then
      select v into v_var from jsonb_array_elements(pr.variantes) v where v->>'id' = it->>'variante';
      if v_var is null then raise exception 'Elige la talla o el color de %', pr.nombre; end if;
      v_mods := public.contaclub_variante_texto(v_var) || v_mods;
    end if;
    v_items := v_items || jsonb_build_array(jsonb_build_object('producto_id', pr.id, 'nombre', pr.nombre, 'precio', pr.precio + v_extra, 'cantidad', v_cant) || case when v_mods = '[]' then '{}'::jsonb else jsonb_build_object('modificadores', v_mods) end || case when v_var is null then '{}'::jsonb else jsonb_build_object('variante', v_var->>'id') end);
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

do $$ declare f record; begin
  for f in select p.oid::regprocedure as firma, p.proname as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname ~ '^contaclub_variante' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.firma);
    if f.n = 'contaclub_variantes_mover' then execute format('grant execute on function %s to authenticated', f.firma); end if;
  end loop;
end $$;

commit;

select case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'negocio_carta_productos' and column_name = 'variantes')
  and (select count(*) from pg_trigger where tgname in ('contaclub_variantes_total', 'contaclub_variantes_entra', 'contaclub_variantes_cambia')) = 3 then 'listo' else 'falta algo' end as tallas_y_colores;
