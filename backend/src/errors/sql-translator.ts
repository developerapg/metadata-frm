/**
 * Traductor SQLSTATE → mensaje legible en español (FR-RT-10).
 *
 * INVARIANTE: este módulo es la ÚNICA frontera donde los códigos SQLSTATE crudos
 * son visibles. Designer y Runtime SOLO ven `SqlError.userMessage`.
 *
 * Códigos cubiertos en MVP (PostgreSQL):
 *   23505 unique_violation              → "Ya existe un registro con ese valor único"
 *   23503 foreign_key_violation         → "Referencia a un registro que no existe"
 *   23502 not_null_violation            → "El campo X es obligatorio"
 *   23514 check_violation               → "El valor no cumple la regla de validación"
 *   22001 string_data_right_truncation  → "Texto demasiado largo para el campo"
 *   22003 numeric_value_out_of_range    → "Valor numérico fuera del rango permitido"
 *   22P02 invalid_text_representation   → "Formato inválido para el tipo de dato"
 *   22008 datetime_field_overflow       → "Fecha/hora fuera de rango"
 *   42501 insufficient_privilege        → "No tienes permisos para esta operación"
 *   42P01 undefined_table               → "La tabla no existe en la base de datos"
 *   42703 undefined_column              → "La columna no existe en la tabla"
 *   08006 connection_failure            → "Error de conexión a la base de datos"
 *   08001 sqlclient_unable_to_establish → "No se pudo conectar a la base de datos"
 *   08003 connection_does_not_exist     → "La conexión a la base de datos se perdió"
 *   53300 too_many_connections          → "Demasiadas conexiones simultáneas, intenta más tarde"
 *   57014 query_canceled                → "La consulta fue cancelada (timeout)"
 *   40001 serialization_failure         → "Conflicto de concurrencia, reintenta la operación"
 */

import { SqlError } from '../db/adapter.js';

interface PgErrorShape {
  code?: string;
  detail?: string;
  table?: string;
  column?: string;
  constraint?: string;
  message?: string;
}

export function translateSqlError(err: unknown): SqlError {
  const e = err as PgErrorShape;
  const code = e.code;
  const userMessage = messageFor(code, e);
  return new SqlError(userMessage, code, err);
}

function messageFor(code: string | undefined, e: PgErrorShape): string {
  switch (code) {
    case '23505':
      return e.constraint
        ? `Ya existe un registro con ese valor único (${e.constraint}).`
        : 'Ya existe un registro con ese valor único.';
    case '23503':
      return e.detail
        ? `Violación de clave foránea: ${e.detail}`
        : 'Referencia a un registro que no existe en la tabla relacionada.';
    case '23502':
      return e.column
        ? `El campo "${e.column}" es obligatorio y no puede quedar vacío.`
        : 'Falta un valor obligatorio.';
    case '23514':
      return e.constraint
        ? `El valor no cumple la regla de validación (${e.constraint}).`
        : 'El valor no cumple una regla de validación de la base de datos.';
    case '22001':
      return 'El texto es demasiado largo para el campo.';
    case '22003':
      return 'El valor numérico está fuera del rango permitido.';
    case '22P02':
      return 'Formato inválido para el tipo de dato esperado.';
    case '22008':
      return 'Valor de fecha/hora fuera de rango.';
    case '42501':
      return 'No tienes permisos para realizar esta operación en la base de datos.';
    case '42P01':
      return e.table
        ? `La tabla "${e.table}" no existe en la base de datos.`
        : 'La tabla no existe en la base de datos.';
    case '42703':
      return e.column
        ? `La columna "${e.column}" no existe en la tabla.`
        : 'La columna no existe en la tabla.';
    case '08001':
    case '08006':
      return 'No se pudo conectar a la base de datos. Verifica host, puerto y credenciales.';
    case '08003':
      return 'La conexión con la base de datos se perdió. Reintenta la operación.';
    case '53300':
      return 'Demasiadas conexiones simultáneas a la base de datos. Intenta más tarde.';
    case '57014':
      return 'La consulta fue cancelada (timeout).';
    case '40001':
      return 'Conflicto de concurrencia. Reintenta la operación.';
    default:
      return e.message ?? 'Error inesperado al ejecutar la operación en la base de datos.';
  }
}
