import type { LogicalDataType } from '../../types/entity';
import type { FilterOperator } from '../../types/runtime';

/** Operadores aplicables a cada dataType. Mantiene a la UI honesta. */
export function operatorsFor(dataType: LogicalDataType): FilterOperator[] {
  switch (dataType) {
    case 'string':
    case 'uuid':
      return ['=', '<>', 'LIKE', 'ILIKE', 'IS NULL', 'IS NOT NULL'];
    case 'integer':
    case 'decimal':
    case 'date':
    case 'datetime':
      return ['=', '<>', '<', '<=', '>', '>=', 'IS NULL', 'IS NOT NULL'];
    case 'boolean':
      return ['=', '<>', 'IS NULL', 'IS NOT NULL'];
    case 'json':
      return ['IS NULL', 'IS NOT NULL'];
    default:
      return ['=', '<>', 'IS NULL', 'IS NOT NULL'];
  }
}

/** ¿El operador requiere campo de valor? (IS NULL / IS NOT NULL no). */
export function operatorNeedsValue(op: FilterOperator): boolean {
  return op !== 'IS NULL' && op !== 'IS NOT NULL';
}

/** Coerce string del input al tipo lógico antes de enviar al backend. */
export function coerceValue(raw: string, dataType: LogicalDataType): unknown {
  if (raw === '') return null;
  switch (dataType) {
    case 'integer':
      return Number.parseInt(raw, 10);
    case 'decimal':
      return Number.parseFloat(raw);
    case 'boolean':
      return raw === 'true' || raw === '1' || raw.toLowerCase() === 'sí';
    default:
      return raw;
  }
}
