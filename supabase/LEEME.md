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

## Recordatorios

`09_recordatorios.sql`, también en ContaClub y después del 07 (no hay 08). Crea
`contaclub_recordatorios`: lo que se manda desde Admin > Avisos al panel de un
negocio, si lo vio, y cuándo se le abrió el chat de WhatsApp.

- La barra de vencimiento (`aviso-cobro.js`) sigue saliendo sola, sin esto.
- El negocio ve el último sin cerrar. Si ya pagó, deja de mostrarse.
- WhatsApp se anota al abrir el chat; no se sabe si el mensaje se envió.

## Videos en los productos

`10_videos.sql`, también en ContaClub y después del 09. Agrega `video_url` a los
productos y deja que el depósito `contenido` reciba mp4 y webm de hasta 30 MB.

- Los videos son del plan Premium y de la prueba gratis: `11_planes_y_videos.sql`.
  Sin ese SQL el botón "Subir video" no aparece y la carta muestra las fotos.
- El video se recorta y se comprime en el navegador de quien lo sube
  (`video-subir.js`): máximo 15 segundos, vertical, unos 9 MB como mucho.
- En la carta solo se descarga el que se está viendo (`carta-video.js`). Si el
  cliente tiene activado el ahorro de datos, ve la foto y un botón para reproducir.
- Lo que más gasta es la transferencia de Supabase: cada vez que alguien ve un
  video por primera vez se descarga completo.

## Planes y videos

`11_planes_y_videos.sql`, también en ContaClub y después del 10.

- Quita el plan que cobraba por % de ventas. Quien siguiera ahí pasa a Pro. Los
  cobros viejos se conservan y se marcan como pagados desde Admin.
- El día de pago se conserva si el negocio paga en los 5 días de gracia.
- Los videos son de Premium y de la prueba gratis. Al bajar de plan quedan
  guardados, pero la carta muestra la foto.
