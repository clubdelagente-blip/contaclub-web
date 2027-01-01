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
