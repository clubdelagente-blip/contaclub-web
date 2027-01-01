# Cobro de mensualidades — puesta en marcha

1. En el Supabase de **ContaClub** (no el del Club): SQL Editor → pegar
   `01_cobros.sql` completo → Run. Al final muestra los negocios activos que
   aún no tienen fecha de vencimiento.
2. Publicar la web (merge de la rama).
3. En el Admin, usar "+1 mes" en los negocios actuales que ya pagaron.

## Reglas

- El negocio transfiere a la llave y sube el comprobante; el Admin lo revisa
  y toca "+1 mes".
- Cada pago suma un mes desde el vencimiento, o desde hoy si ya venció.
- El aviso sale 5 días antes. Se suspende al pasar 5 días de vencido.
- Un negocio sin fecha de vencimiento nunca se suspende.
- La suspensión bloquea el panel; la carta pública sigue visible.

Prueba: `pruebas/cobros.sh` (Postgres local).

## Mínimo del plan por % (Premium)

`02_minimo_premium.sql`, también en ContaClub y después del 01. Se cobra el
mayor entre el % y el mínimo, desde el primer mes completo. Solo a negocios
registrados desde `minimo_desde`; los anteriores siguen igual. Se aplica al
tocar "Calcular cobros del mes pasado" en el Admin.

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

El camino de un negocio nuevo: registro → `empezar.html` (plan y pago,
negocio, productos, diseño, cobros, cuentas, código QR) → `dashboard.html`.
`pagar-implementacion.html` queda para renovar.
