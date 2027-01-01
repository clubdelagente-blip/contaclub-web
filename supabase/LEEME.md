# Cobro de mensualidades — puesta en marcha

1. En el Supabase de **ContaClub** (no el del Club): SQL Editor → pegar
   `01_cobros.sql` completo → Run. Al final muestra los negocios activos que
   aún no tienen fecha de vencimiento.
2. Publicar la web (merge de la rama).
3. En el Admin, usar "Sumar un mes" en los negocios actuales que ya pagaron.

## Reglas

- El negocio transfiere a la llave y sube el comprobante; el Admin lo revisa
  y toca "Aprobar pago".
- Cada pago suma un mes desde el vencimiento, o desde hoy si ya venció.
- El aviso sale 5 días antes. Se suspende al pasar 5 días de vencido.
- Un negocio sin fecha de vencimiento nunca se suspende.
- La suspensión bloquea el panel; la carta pública sigue visible.

Prueba: `pruebas/cobros.sh` (Postgres local).

## Mínimo del plan por % (Premium)

`02_minimo_premium.sql`, también en ContaClub y después del 01. Se cobra el
mayor entre el % y el mínimo, desde el primer mes completo. Solo a negocios
registrados desde `minimo_desde`; los anteriores siguen igual. Se aplica al
tocar "Calcular" en Admin > Ingresos.

## Estilo de la carta

`03_estilo_carta.sql`, también en ContaClub. Agrega `carta_estilo` (reels,
carrusel, vitrina o lista) y la función pública que lo lee. Todos quedan en
Reels hasta que elijan otro en Carta > Apariencia. Mientras no se corra, las
cartas se ven en Reels y el selector no aparece en el panel. El código de los
estilos vive en `carta-estilos.js` y `carta-estilos.css` de El Club.

## Tipos de negocio

`04_tipos_negocio.sql`, también en ContaClub. Quita el límite de valores de
`carta_tipo_negocio` si existe (bar y ropa son nuevos) y devuelve dos
renglones: ambos deben decir "listo". Qué cambia por tipo (palabras, estilo,
categorías de cuentas) vive en `negocio-tipos.js` de El Club.

El camino de un negocio nuevo: registro → `empezar.html` (tipo de
negocio) → `dashboard.html`, con 7 días de prueba. Se paga en
`empezar.html#pago`. Ya activo, Inicio lo guía para configurar productos, diseño,
cobros y cuentas (`empezar.html#productos`, `#diseno`…).
`pagar-implementacion.html` queda para renovar.

## Panel de administración

`05_admin.sql`, también en ContaClub y después del 01 y 02. Agrega los gastos
de ContaClub, el registro de implementaciones con su valor y el resumen de
correos y ventas por negocio. Solo lo usa el Admin. Sin correrlo, `admin.html`
funciona pero no muestra gastos, correos ni ventas.

Una implementación marcada como pagada antes de esto no tiene valor guardado,
así que no aparece en los ingresos.

## Prueba gratis, Premium y pagos de varios meses

`06_prueba_y_premium.sql`, también en ContaClub y después del 01 al 05. Se corre
**antes** de publicar el código. Hace esto:

- Cada cuenta nueva arranca con 7 días y todo abierto (`contaclub_prueba_hasta`).
  Sin pago se pausan el panel y la carta; no se borra nada.
- Quita la implementación. Quien ya la pagó conserva Costos.
- Premium pasa a $79.900 fijos. El plan por % queda oculto, con sus clientes.
- Se puede pagar 1, 3, 6 o 12 meses. El descuento está en cada plan
  (`descuento_3`, `descuento_6`, `descuento_12`) y se cambia en Admin > Planes.
  Lo que elige el negocio solo informa: los meses los confirma el Admin.
- Equipo con PIN (`equipo.html`), caja e inventario.

El valor se calcula en `contaclub_total`; `precios.js` repite la cuenta para
mostrarla. Si cambia una, cambia la otra.

## Tallas y colores

`07_tallas.sql`, también en ContaClub y después del 06 (si se repite el 06, hay
que repetir este). Se puede correr antes de publicar: sin el código nuevo no
cambia nada, y el código nuevo sin este SQL solo esconde la opción.

- `negocio_carta_productos.variantes` = `[{id, talla, color, n}]`.
  `stock_cantidad` es siempre la suma; la calcula la base.
- Cada renglón del pedido lleva `variante` (el id). La base valida que quede y la
  descuenta al entrar el pedido, sin importar de dónde venga. Al cancelar vuelve.
- Inventario usa `contaclub_variantes_mover`.

## Avisos de vencimiento por correo

`08_avisos_correo.sql`, también en ContaClub y después del 01 al 07. Arranca
apagado: se prende en Admin > Ajustes con la clave de Resend (permiso "Sending
access"), que queda cifrada en Vault. El dominio `contaclub.online` tiene que
estar verificado en Resend; los correos salen de `avisos@contaclub.online`.

- Se envían a las 9 a. m. (Colombia): 2 días antes de terminar la prueba, 5 días
  antes de vencer el plan, y el mismo día. Una vez por fecha de vencimiento.
- A las 10, 11 y 12 solo se reintentan los que fallaron.
- No se escribe a pausados, al plan por %, ni a quien tiene un comprobante por
  revisar. La regla del comprobante es la misma de `comprobanteNuevo` en `admin.js`.
- Queda registro en `contaclub_avisos`; el Admin muestra los últimos.
