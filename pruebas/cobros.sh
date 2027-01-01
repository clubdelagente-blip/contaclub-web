#!/usr/bin/env bash
# Crea una base temporal, aplica la migración dos veces (debe poder
# repetirse) y corre las pruebas. Necesita psql y permiso para crear bases.
set -euo pipefail
cd "$(dirname "$0")/.."
BD="contaclub_prueba_$$"
createdb "$BD"
trap 'dropdb "$BD"; for r in anon authenticated service_role; do dropuser --if-exists $r; done' EXIT
P="psql -q -X -v ON_ERROR_STOP=1 -d $BD"
$P -f pruebas/base.sql
for _ in 1 2; do sed '/create extension/d' supabase/01_cobros.sql supabase/02_minimo_premium.sql supabase/03_estilo_carta.sql supabase/04_tipos_negocio.sql supabase/05_admin.sql supabase/06_prueba_y_premium.sql supabase/07_tallas.sql supabase/09_recordatorios.sql | $P >/dev/null; done
$P -f pruebas/cobros.sql
$P -f pruebas/minimo.sql
$P -f pruebas/estilo.sql
$P -f pruebas/tipos.sql
$P -f pruebas/admin.sql
$P -f pruebas/premium.sql
$P -f pruebas/tallas.sql
$P -f pruebas/recordatorios.sql
