import type { LocalStore } from '../../db/local/store.js';

export interface AuditEntry {
  connectionId: number;
  formId: string;
  entityId: string;
  physicalTable: string;
  operation: 'insert' | 'update' | 'delete';
  pk?: Record<string, unknown>;
  success: boolean;
  errorMessage?: string;
}

/**
 * Audit log de operaciones CRUD del Runtime. Persistido en SQLite local del MFT
 * (no en la BD del negocio). El visor de log llega en una fase posterior; por
 * ahora solo se escribe.
 */
export class AuditRepository {
  constructor(private readonly store: LocalStore) {}

  record(entry: AuditEntry): void {
    try {
      this.store.db
        .prepare(
          `INSERT INTO operation_log
             (connection_id, form_id, entity_id, physical_table, operation, pk_json, success, error_message)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          entry.connectionId,
          entry.formId,
          entry.entityId,
          entry.physicalTable,
          entry.operation,
          entry.pk ? JSON.stringify(entry.pk) : null,
          entry.success ? 1 : 0,
          entry.errorMessage ?? null,
        );
    } catch {
      // El audit nunca debe romper la operación del negocio.
      // Errores de escritura se silencian deliberadamente.
    }
  }
}
