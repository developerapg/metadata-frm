import { describe, it, expect } from 'vitest';
import { translateSqlError } from '../src/errors/sql-translator.js';
import { SqlError } from '../src/db/adapter.js';

describe('translateSqlError (FR-RT-10)', () => {
  it('traduce 23505 unique_violation', () => {
    const e = translateSqlError({ code: '23505', constraint: 'customers_email_key' });
    expect(e).toBeInstanceOf(SqlError);
    expect(e.userMessage).toMatch(/ya existe/i);
    expect(e.userMessage).toContain('customers_email_key');
    expect(e.sqlState).toBe('23505');
  });

  it('traduce 23503 foreign_key_violation', () => {
    const e = translateSqlError({ code: '23503', detail: 'Key (customer_id)=(99) is not present in table "customers".' });
    expect(e.userMessage).toMatch(/clave foránea/i);
  });

  it('traduce 23502 not_null con nombre de columna', () => {
    const e = translateSqlError({ code: '23502', column: 'email' });
    expect(e.userMessage).toContain('"email"');
    expect(e.userMessage).toMatch(/obligatorio/i);
  });

  it('traduce 22P02 invalid_text_representation', () => {
    const e = translateSqlError({ code: '22P02', message: 'invalid input syntax for integer' });
    expect(e.userMessage).toMatch(/formato inválido/i);
  });

  it('traduce 42501 insufficient_privilege', () => {
    const e = translateSqlError({ code: '42501' });
    expect(e.userMessage).toMatch(/permisos/i);
  });

  it('traduce 08006 connection_failure', () => {
    const e = translateSqlError({ code: '08006' });
    expect(e.userMessage).toMatch(/conectar/i);
  });

  it('fallback a message original cuando código no está mapeado', () => {
    const e = translateSqlError({ code: '99999', message: 'algo raro pasó' });
    expect(e.userMessage).toBe('algo raro pasó');
    expect(e.sqlState).toBe('99999');
  });

  it('fallback genérico cuando no hay code ni message', () => {
    const e = translateSqlError({});
    expect(e.userMessage).toMatch(/inesperado/i);
  });
});
