-- MFT — METADATA table DDL
-- Conforme a Framework Conceptual v1.1 §4.1 (estructura) y §4.2 (catálogo ObjectType).
-- Ejecutado por DatabaseAdapter.bootstrapMetadata() contra la BD del usuario,
-- dentro del schema elegido al ingestar. Idempotente (IF NOT EXISTS).
-- Performance: GIN sobre Content (consultas JSONB), B-tree sobre parent y ObjectType.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS metadata (
  "IdObject"        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "ObjectName"      VARCHAR(255) NOT NULL,
  "ObjectType"      INTEGER NOT NULL,
  "ObjectTypeName"  VARCHAR(100) NOT NULL,
  "Content"         JSONB NOT NULL DEFAULT '{}'::jsonb,
  "parent"          UUID NULL REFERENCES metadata("IdObject") ON DELETE RESTRICT,
  -- Auditoría operacional (no normativa — útil para diagnóstico/SLA NFR).
  "created_at"      TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at"      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Catálogo ObjectType (Framework §4.2). Códigos no secuenciales por diseño.
COMMENT ON COLUMN metadata."ObjectType" IS
  '1=rootProject, 5=Entity, 6=attribute, 10=FormDefinition (Fase 6), 11=FormField (Fase 7)';

CREATE INDEX IF NOT EXISTS metadata_content_gin     ON metadata USING GIN ("Content");
CREATE INDEX IF NOT EXISTS metadata_parent_idx      ON metadata ("parent");
CREATE INDEX IF NOT EXISTS metadata_object_type_idx ON metadata ("ObjectType");

CREATE OR REPLACE FUNCTION metadata_touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW."updated_at" = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS metadata_touch_updated_at ON metadata;
CREATE TRIGGER metadata_touch_updated_at
  BEFORE UPDATE ON metadata
  FOR EACH ROW EXECUTE FUNCTION metadata_touch_updated_at();
