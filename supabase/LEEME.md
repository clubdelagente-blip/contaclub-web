# Cobro de mensualidades — puesta en marcha

Todo esto va en el proyecto de Supabase de **ContaClub**, no en el del Club.

1. **Base de datos.** SQL Editor → pegar `01_cobros.sql` completo → Run. Al
   final muestra los negocios activos que aún no tienen fecha de vencimiento.
2. **Publicar la web** (merge de la rama). Con esto ya funcionan el bloqueo de
   cuentas sin pagar, el botón "+1 mes", los avisos y la suspensión diaria.
3. **Funciones.** Edge Functions → crear dos, con estos nombres exactos, y
   pegar el `index.ts` de cada carpeta. En las dos, apagar "Verify JWT": cada
   una revisa por su cuenta quién la llama.
   - `contaclub-crear-pago`
   - `contaclub-wompi-webhook`
4. **Secretos** (Edge Functions → Secrets), con las llaves de **pruebas** de
   Wompi primero: `WOMPI_PUBLIC_KEY`, `WOMPI_INTEGRITY_SECRET`,
   `WOMPI_EVENTS_SECRET`. Nunca en este repositorio, que es público.
5. **Wompi** → Desarrolladores → URL de eventos:
   `https://jfoycuylxpgdocfdsusg.supabase.co/functions/v1/contaclub-wompi-webhook`.
   Si esa cuenta de Wompi ya usa una URL de eventos para otro sitio, no la
   reemplaces: usa otra cuenta o comercio.
6. **Probar.** Admin → Pagos → prender "Pagar en línea", pagar con una cuenta
   de prueba y revisar que se active sola. Después cambiar los tres secretos
   por los de producción y repetir el paso 5 en ese ambiente.

## Reglas

- Cada pago suma un mes desde el vencimiento, o desde hoy si ya venció.
- El aviso sale 5 días antes. Se suspende al pasar 5 días de vencido.
- Un negocio sin fecha de vencimiento nunca se suspende.
- La suspensión bloquea el panel; la carta pública sigue visible.
- Un pago anulado en Wompi queda como `anulado` en `contaclub_pagos`, pero
  quitar ese mes se hace a mano.

## Pruebas

`pruebas/cobros.sh` (Postgres local) y
`node --experimental-strip-types --test pruebas/funciones.test.mjs`.
