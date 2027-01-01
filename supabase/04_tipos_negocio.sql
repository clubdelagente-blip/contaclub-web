-- ContaClub: deja guardar los tipos de negocio nuevos (bar y ropa) y revisa
-- que una cuenta pueda armar su carta mientras se aprueba el pago.
-- Se puede correr varias veces. No cambia datos.
do $$
declare r record;
begin
  for r in select conname from pg_constraint
           where conrelid = 'public.aliados'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%carta_tipo_negocio%'
  loop
    execute format('alter table public.aliados drop constraint %I', r.conname);
  end loop;
end $$;

select 'Tipos de negocio' as revision, 'listo' as resultado
union all
select 'Armar la carta sin activar',
  case when count(*) = 0 then 'listo' else 'por revisar: ' || string_agg(tablename || ' / ' || policyname, ', ') end
from pg_policies
where schemaname = 'public'
  and tablename in ('negocio_carta_productos', 'negocio_mesas', 'negocio_categorias_gasto', 'negocio_categorias_ingreso')
  and coalesce(qual, '') || coalesce(with_check, '') ilike '%contaclub_activo%';
