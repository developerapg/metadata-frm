import { test, expect } from '@playwright/test';

/**
 * Happy path completo: conectar → ingestar → diseñar form → CRUD.
 *
 * Pre-requisitos:
 *  - Postgres corriendo con el seed aplicado (backend/tests/fixtures/seed.sql).
 *  - Backend en :3000, frontend en :5173.
 *  - Variables E2E_PG_* exportadas (defaults: localhost/5432/postgres/postgres/postgres).
 *
 * Este test es smoke: verifica los puntos críticos del flujo, no exhaustividad.
 */

const PG = {
  host: process.env.E2E_PG_HOST ?? 'localhost',
  port: process.env.E2E_PG_PORT ?? '5432',
  db: process.env.E2E_PG_DB ?? 'postgres',
  user: process.env.E2E_PG_USER ?? 'postgres',
  password: process.env.E2E_PG_PASSWORD ?? 'postgres',
  schema: process.env.E2E_PG_SCHEMA ?? 'mft_test',
};

const CONN_NAME = `e2e_${Date.now()}`;

test.describe.serial('MFT happy path', () => {
  test('1. crear conexión y activarla', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /nueva conexión/i }).first().click();

    await page.getByLabel(/nombre/i).fill(CONN_NAME);
    await page.getByLabel(/host/i).fill(PG.host);
    await page.getByLabel(/puerto/i).fill(PG.port);
    await page.getByLabel(/base de datos/i).fill(PG.db);
    await page.getByLabel(/schema/i).fill(PG.schema);
    await page.getByLabel(/usuario/i).fill(PG.user);
    await page.getByLabel(/contraseña/i).fill(PG.password);

    await page.getByRole('button', { name: /probar/i }).click();
    await expect(page.getByText(/conectado|ok/i)).toBeVisible({ timeout: 10_000 });

    await page.getByRole('button', { name: /guardar/i }).click();
    await expect(page.getByText(CONN_NAME)).toBeVisible();

    await page.getByRole('button', { name: /activar/i }).first().click();
  });

  test('2. ingestar schema mft_test', async ({ page }) => {
    await page.goto('/');
    // Navegar a Schema Ingestion via sidebar
    await page.getByRole('link', { name: /ingesta/i }).click();

    await page.getByRole('button', { name: /descubrir/i }).click();
    await expect(page.getByText(/customer/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/audit_no_pk/i)).toContainText(/sin pk|omitida/i);

    await page.getByRole('button', { name: /ejecutar ingesta/i }).click();
    await expect(page.getByText(/completada|finalizada|✓/i)).toBeVisible({ timeout: 30_000 });
  });

  test('3. diseñar form CRUD sobre customer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /diseñar/i }).first().click();

    // Click-to-add 3 atributos
    for (const attr of ['email', 'name', 'country_id']) {
      await page.getByText(attr, { exact: true }).first().click();
    }

    const nameInput = page.getByPlaceholder(/nombre del formulario/i);
    await nameInput.fill('customer_crud');

    await page.getByRole('button', { name: /guardar/i }).click();
    await expect(page.getByText(/guardado/i)).toBeVisible({ timeout: 5_000 });
  });

  test('4. CRUD: crear, editar, eliminar registro', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /ejecutar/i }).first().click();

    // List render
    await expect(page.getByText('ada@example.com')).toBeVisible({ timeout: 5_000 });

    // Crear
    await page.getByRole('button', { name: /nuevo registro/i }).click();
    await page.getByLabel(/email/i).fill('test@example.com');
    await page.getByLabel(/^name$|^nombre$/i).fill('Test User');
    await page.getByRole('button', { name: /guardar/i }).click();
    await expect(page.getByText('test@example.com')).toBeVisible({ timeout: 5_000 });

    // Editar
    await page.getByRole('button', { name: /editar registro/i }).last().click();
    const name = page.getByLabel(/^name$|^nombre$/i);
    await name.fill('Test User Updated');
    await page.getByRole('button', { name: /guardar/i }).click();
    await expect(page.getByText('Test User Updated')).toBeVisible();

    // Eliminar
    await page.getByRole('button', { name: /eliminar registro/i }).last().click();
    await page.getByRole('button', { name: /confirmar|eliminar/i }).click();
    await expect(page.getByText('test@example.com')).not.toBeVisible({ timeout: 5_000 });
  });
});
