import { describe, it, expect } from 'vitest';
import {
  validateArtifact,
  ArtifactValidationError,
  type RootProjectContent,
  type EntityContent,
  type AttributeContent,
  type FormDefinitionContent,
} from '../src/schemas/index.js';

const UUID_A = '00000000-0000-4000-8000-000000000001';
const UUID_B = '00000000-0000-4000-8000-000000000002';

describe('AJV — rootProject (Framework §5.1)', () => {
  it('acepta rootProject mínimo con version', () => {
    const c: RootProjectContent = { version: 1 };
    expect(() => validateArtifact('rootProject', c)).not.toThrow();
  });

  it('acepta rootProject con description y tags', () => {
    const c: RootProjectContent = {
      description: 'Plataforma e-commerce',
      version: 1,
      tags: ['core', 'produccion'],
    };
    expect(() => validateArtifact('rootProject', c)).not.toThrow();
  });

  it('rechaza si falta version', () => {
    expect(() => validateArtifact('rootProject', {})).toThrow(ArtifactValidationError);
  });
});

describe('AJV — Entity (Framework §5.2)', () => {
  it('acepta Entity con name + source mínimos', () => {
    const c: EntityContent = { name: 'Customer', source: 'customers' };
    expect(() => validateArtifact('Entity', c)).not.toThrow();
  });

  it('acepta Entity con relations apuntando a UUIDs', () => {
    const c: EntityContent = {
      name: 'Order',
      source: 'orders',
      attributes: [UUID_A],
      relations: [
        { id: 'rel_001', relatedEntity: UUID_B, cardinality: '1:N', relatedAttribute: UUID_A },
      ],
    };
    expect(() => validateArtifact('Entity', c)).not.toThrow();
  });

  it('rechaza Relation con cardinality fuera del enum', () => {
    expect(() =>
      validateArtifact('Entity', {
        name: 'X',
        source: 'x',
        relations: [{ id: 'rel_001', relatedEntity: UUID_B, cardinality: 'many-to-one' }],
      }),
    ).toThrow(ArtifactValidationError);
  });

  it('rechaza si relatedEntity no es UUID', () => {
    expect(() =>
      validateArtifact('Entity', {
        name: 'X',
        source: 'x',
        relations: [{ id: 'rel_001', relatedEntity: 'not-a-uuid', cardinality: '1:N' }],
      }),
    ).toThrow(ArtifactValidationError);
  });
});

describe('AJV — Attribute (Framework §5.3)', () => {
  it('acepta Attribute con separación negocio/metadata', () => {
    const c: AttributeContent = {
      name: 'customer_id',
      dataType: 'uuid',
      required: true,
      unique: false,
      isBusinessKey: false,
      metadata: {
        source: 'customer_id',
        isPrimaryKey: false,
        isForeignKey: true,
        foreignKeyRef: 'rel_001',
        constraints: {},
      },
    };
    expect(() => validateArtifact('Attribute', c)).not.toThrow();
  });

  it('rechaza dataType fuera del catálogo §5.3.1', () => {
    expect(() =>
      validateArtifact('Attribute', {
        name: 'x',
        dataType: 'martian',
        required: false,
        unique: false,
        isBusinessKey: false,
        metadata: { source: 'x', isPrimaryKey: false, isForeignKey: false, constraints: {} },
      }),
    ).toThrow(ArtifactValidationError);
  });

  it('rechaza si falta el bloque metadata', () => {
    expect(() =>
      validateArtifact('Attribute', {
        name: 'x',
        dataType: 'string',
        required: false,
        unique: false,
        isBusinessKey: false,
      }),
    ).toThrow(ArtifactValidationError);
  });
});

describe('AJV — FormDefinition (Framework §6 — MVP Fase 7)', () => {
  const baseField = { attributeId: UUID_A };

  it('acepta FormDefinition mínimo CRUD', () => {
    const c: FormDefinitionContent = {
      name: 'CustomerEdit',
      entity: UUID_B,
      mode: 'crud',
      version: 1,
      fields: [baseField],
    };
    expect(() => validateArtifact('FormDefinition', c)).not.toThrow();
  });

  it('acepta overrides completos por campo (label, placeholder, helpText, required, validations, xPath)', () => {
    const c: FormDefinitionContent = {
      name: 'CustomerEdit',
      entity: UUID_B,
      mode: 'crud',
      version: 2,
      fields: [
        {
          attributeId: UUID_A,
          label: 'Correo electrónico',
          placeholder: 'tu@email.com',
          helpText: 'Será usado para notificaciones',
          required: true,
          validations: { minLength: 5, maxLength: 120 },
          xPath: '/customer/email',
        },
      ],
    };
    expect(() => validateArtifact('FormDefinition', c)).not.toThrow();
  });

  it('rechaza mode fuera del enum', () => {
    expect(() =>
      validateArtifact('FormDefinition', {
        name: 'x', entity: UUID_B, mode: 'wizard', version: 1, fields: [baseField],
      }),
    ).toThrow(ArtifactValidationError);
  });

  it('rechaza entity que no es UUID', () => {
    expect(() =>
      validateArtifact('FormDefinition', {
        name: 'x', entity: 'not-a-uuid', mode: 'crud', version: 1, fields: [baseField],
      }),
    ).toThrow(ArtifactValidationError);
  });

  it('rechaza attributeId que no es UUID', () => {
    expect(() =>
      validateArtifact('FormDefinition', {
        name: 'x', entity: UUID_B, mode: 'crud', version: 1,
        fields: [{ attributeId: 'not-a-uuid' }],
      }),
    ).toThrow(ArtifactValidationError);
  });

  it('rechaza version < 1', () => {
    expect(() =>
      validateArtifact('FormDefinition', {
        name: 'x', entity: UUID_B, mode: 'crud', version: 0, fields: [baseField],
      }),
    ).toThrow(ArtifactValidationError);
  });
});
