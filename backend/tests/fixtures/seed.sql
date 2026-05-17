-- Seed SQL para tests e2e — schema "mft_test" con 5 tablas + FKs.
-- Aplicar contra una BD Postgres limpia: psql -f seed.sql

DROP SCHEMA IF EXISTS mft_test CASCADE;
CREATE SCHEMA mft_test;

CREATE TABLE mft_test.country (
  id     SERIAL PRIMARY KEY,
  code   VARCHAR(2)  NOT NULL UNIQUE,
  name   VARCHAR(64) NOT NULL
);

CREATE TABLE mft_test.customer (
  id          SERIAL PRIMARY KEY,
  email       VARCHAR(120) NOT NULL UNIQUE,
  name        VARCHAR(120) NOT NULL,
  country_id  INTEGER REFERENCES mft_test.country(id),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE mft_test.product (
  id        SERIAL PRIMARY KEY,
  sku       VARCHAR(32) NOT NULL UNIQUE,
  title     VARCHAR(200) NOT NULL,
  price     NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  in_stock  BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE mft_test.order_header (
  id           SERIAL PRIMARY KEY,
  customer_id  INTEGER NOT NULL REFERENCES mft_test.customer(id),
  order_date   DATE NOT NULL DEFAULT CURRENT_DATE,
  total        NUMERIC(12,2) NOT NULL DEFAULT 0
);

-- Tabla sin PK — debe ser omitida en ingesta (FR-SI-08).
CREATE TABLE mft_test.audit_no_pk (
  ts      TIMESTAMPTZ NOT NULL,
  action  VARCHAR(40) NOT NULL
);

INSERT INTO mft_test.country (code, name) VALUES
  ('CO', 'Colombia'),
  ('MX', 'México'),
  ('AR', 'Argentina');

INSERT INTO mft_test.customer (email, name, country_id) VALUES
  ('ada@example.com',    'Ada Lovelace',   1),
  ('alan@example.com',   'Alan Turing',    2),
  ('grace@example.com',  'Grace Hopper',   3);

INSERT INTO mft_test.product (sku, title, price) VALUES
  ('SKU-001', 'Cuaderno A4',  12.50),
  ('SKU-002', 'Lápiz HB',      1.20),
  ('SKU-003', 'Borrador',      0.80);
