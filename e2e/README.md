# Tests e2e — Playwright

Smoke test del happy path completo: conectar BD → ingestar → diseñar form → CRUD.

## Setup (una sola vez)

```bash
# Desde la raíz del repo
npm install -D @playwright/test
npx playwright install chromium
```

## Preparar BD de prueba

Aplica el seed contra un Postgres local:

```bash
psql -h localhost -U postgres -d postgres -f backend/tests/fixtures/seed.sql
```

Esto crea el schema `mft_test` con tablas `country`, `customer`, `product`, `order_header` + `audit_no_pk` (esta última sin PK, debe omitirse en ingesta).

## Variables esperadas

Defínelas antes de correr, o el test las pide al arrancar:

```
E2E_PG_HOST=localhost
E2E_PG_PORT=5432
E2E_PG_DB=postgres
E2E_PG_USER=postgres
E2E_PG_PASSWORD=postgres
E2E_PG_SCHEMA=mft_test
```

## Correr

```bash
# Backend y frontend deben estar arrancados (npm run dev en cada uno)
npx playwright test
```

O usar el webServer config para que Playwright los arranque automáticamente.

## Cobertura del smoke test

1. Crear conexión `e2e-test` con las variables.
2. Probar conexión → badge verde.
3. Activar conexión → navegar a Schema Ingestion.
4. Descubrir tablas → debe listar las 4 ingestables + `audit_no_pk` como omitida.
5. Ejecutar ingesta → log SSE en vivo → resumen con 4 entidades.
6. Ir a Home → tabla de entidades.
7. Click Diseñar en `Customer` → canvas vacío.
8. Arrastrar 3 attributes (email, name, country_id) → guardar form CRUD "customer_crud".
9. Ir a Runtime → seleccionar entidad Customer + form customer_crud.
10. Listar registros → ver 3 filas (Ada/Alan/Grace).
11. Click ➕ Nuevo → crear registro `test@example.com / Test User / Colombia`.
12. Click ✏️ en el nuevo → editar nombre → guardar.
13. Click 🗑 → confirmar eliminación.
14. Verificar que la lista vuelve a 3 filas.
