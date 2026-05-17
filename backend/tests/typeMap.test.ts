import { describe, it, expect } from 'vitest';
import { mapPgType } from '../src/db/pg/typeMap.js';

describe('mapPgType', () => {
  it('maps common string types', () => {
    expect(mapPgType('character varying')).toBe('string');
    expect(mapPgType('text')).toBe('string');
    expect(mapPgType('varchar')).toBe('string');
  });

  it('maps integer family', () => {
    expect(mapPgType('integer')).toBe('integer');
    expect(mapPgType('bigint')).toBe('integer');
    expect(mapPgType('int4')).toBe('integer');
  });

  it('maps timestamps and date', () => {
    expect(mapPgType('timestamp with time zone')).toBe('datetime');
    expect(mapPgType('timestamptz')).toBe('datetime');
    expect(mapPgType('date')).toBe('date');
  });

  it('time/timetz/bytea no están en catálogo §5.3.1 → unknown (FR-SI-07)', () => {
    expect(mapPgType('time with time zone')).toBe('unknown');
    expect(mapPgType('time')).toBe('unknown');
    expect(mapPgType('bytea')).toBe('unknown');
  });

  it('maps json and uuid', () => {
    expect(mapPgType('jsonb')).toBe('json');
    expect(mapPgType('uuid')).toBe('uuid');
  });

  it('is case- and whitespace-insensitive', () => {
    expect(mapPgType('  Integer  ')).toBe('integer');
    expect(mapPgType('JSONB')).toBe('json');
  });

  it('falls back to unknown for unmapped types', () => {
    expect(mapPgType('tsvector')).toBe('unknown');
    expect(mapPgType('citext_array')).toBe('unknown');
  });
});
