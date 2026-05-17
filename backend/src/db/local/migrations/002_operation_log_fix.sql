-- Fase 9: ajustar operation_log para audit de runtime CRUD.
-- En 001 form_id quedó INTEGER pero el FormDefinition es UUID;
-- además faltaba connection_id. Reescribimos limpio.

DROP TABLE IF EXISTS operation_log;

CREATE TABLE operation_log (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  ts             TEXT NOT NULL DEFAULT (datetime('now')),
  connection_id  INTEGER NOT NULL,
  form_id        TEXT NOT NULL,
  entity_id      TEXT NOT NULL,
  physical_table TEXT NOT NULL,
  operation      TEXT NOT NULL CHECK (operation IN ('insert','update','delete')),
  pk_json        TEXT,
  success        INTEGER NOT NULL,
  error_message  TEXT
);

CREATE INDEX operation_log_ts_idx ON operation_log (ts);
CREATE INDEX operation_log_form_idx ON operation_log (form_id);
