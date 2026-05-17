import { MetadataStore } from '../../db/metadata-store.js';
import { ConnectionsService, HttpError } from '../connections/service.js';
import {
  OBJECT_TYPE,
  validateArtifact,
  ArtifactValidationError,
  type FormDefinitionContent,
  type FormFieldEntry,
  type FormMode,
} from '../../schemas/index.js';

export interface FormSummary {
  id: string;
  name: string;
  entityId: string;
  mode: FormMode;
  version: number;
  fieldCount: number;
  updatedAt: string;
}

export interface FormDetail extends FormSummary {
  description?: string;
  fields: FormFieldEntry[];
}

export interface SaveFormInput {
  name: string;
  description?: string;
  entityId: string;
  mode: FormMode;
  fields: FormFieldEntry[];
}

export class FormsService {
  constructor(private readonly connections: ConnectionsService) {}

  async listByEntity(connectionId: number, entityId: string): Promise<FormSummary[]> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const store = new MetadataStore(cfg);
    try {
      const children = await store.findChildren(entityId);
      return children
        .filter((r) => r.ObjectType === OBJECT_TYPE.FormDefinition)
        .map((r) => toSummary(r.IdObject, r.Content as FormDefinitionContent, r.updated_at));
    } finally {
      await store.close();
    }
  }

  async get(connectionId: number, formId: string): Promise<FormDetail> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const store = new MetadataStore(cfg);
    try {
      const row = await store.findById(formId);
      if (!row || row.ObjectType !== OBJECT_TYPE.FormDefinition) {
        throw new HttpError(404, `FormDefinition ${formId} no encontrado`);
      }
      const content = row.Content as FormDefinitionContent;
      return {
        ...toSummary(row.IdObject, content, row.updated_at),
        description: content.description,
        fields: content.fields,
      };
    } finally {
      await store.close();
    }
  }

  async create(connectionId: number, input: SaveFormInput): Promise<FormDetail> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const store = new MetadataStore(cfg);
    try {
      await assertEntityExists(store, input.entityId);
      await assertFieldsReferenceEntityAttributes(store, input.entityId, input.fields);
      await assertUniqueNameWithinEntity(store, input.entityId, input.name, null);

      const content: FormDefinitionContent = {
        name: input.name,
        ...(input.description ? { description: input.description } : {}),
        entity: input.entityId,
        mode: input.mode,
        version: 1,
        fields: input.fields,
      };
      try {
        validateArtifact('FormDefinition', content);
      } catch (err) {
        if (err instanceof ArtifactValidationError) {
          throw new HttpError(400, err.message);
        }
        throw err;
      }

      const row = await store.insertArtifact({
        objectType: OBJECT_TYPE.FormDefinition,
        objectName: input.name,
        parent: input.entityId,
        content,
      });
      return {
        ...toSummary(row.IdObject, content, row.updated_at),
        description: content.description,
        fields: content.fields,
      };
    } finally {
      await store.close();
    }
  }

  async update(connectionId: number, formId: string, input: SaveFormInput): Promise<FormDetail> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const store = new MetadataStore(cfg);
    try {
      const existing = await store.findById(formId);
      if (!existing || existing.ObjectType !== OBJECT_TYPE.FormDefinition) {
        throw new HttpError(404, `FormDefinition ${formId} no encontrado`);
      }
      const prev = existing.Content as FormDefinitionContent;

      // No permitir cambiar la Entity de un form existente — la entidad define el contrato.
      if (prev.entity !== input.entityId) {
        throw new HttpError(
          400,
          'No se puede cambiar la Entity de un FormDefinition existente. Crea uno nuevo.',
        );
      }

      await assertFieldsReferenceEntityAttributes(store, input.entityId, input.fields);
      await assertUniqueNameWithinEntity(store, input.entityId, input.name, formId);

      const content: FormDefinitionContent = {
        name: input.name,
        ...(input.description ? { description: input.description } : {}),
        entity: input.entityId,
        mode: input.mode,
        version: prev.version + 1,
        fields: input.fields,
      };
      try {
        validateArtifact('FormDefinition', content);
      } catch (err) {
        if (err instanceof ArtifactValidationError) {
          throw new HttpError(400, err.message);
        }
        throw err;
      }

      await store.updateNameAndContent(formId, input.name, content);
      return {
        ...toSummary(formId, content, new Date().toISOString()),
        description: content.description,
        fields: content.fields,
      };
    } finally {
      await store.close();
    }
  }

  async delete(connectionId: number, formId: string): Promise<void> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const store = new MetadataStore(cfg);
    try {
      const row = await store.findById(formId);
      if (!row || row.ObjectType !== OBJECT_TYPE.FormDefinition) {
        throw new HttpError(404, `FormDefinition ${formId} no encontrado`);
      }
      await store.deleteById(formId);
    } finally {
      await store.close();
    }
  }
}

function toSummary(id: string, content: FormDefinitionContent, updatedAt: string): FormSummary {
  return {
    id,
    name: content.name,
    entityId: content.entity,
    mode: content.mode,
    version: content.version,
    fieldCount: content.fields.length,
    updatedAt,
  };
}

async function assertEntityExists(store: MetadataStore, entityId: string): Promise<void> {
  const row = await store.findById(entityId);
  if (!row || row.ObjectType !== OBJECT_TYPE.Entity) {
    throw new HttpError(404, `Entity ${entityId} no encontrada`);
  }
}

async function assertFieldsReferenceEntityAttributes(
  store: MetadataStore,
  entityId: string,
  fields: FormFieldEntry[],
): Promise<void> {
  if (fields.length === 0) {
    throw new HttpError(400, 'El form debe tener al menos un campo.');
  }
  const children = await store.findChildren(entityId);
  const validAttrIds = new Set(
    children.filter((c) => c.ObjectType === OBJECT_TYPE.attribute).map((c) => c.IdObject),
  );
  const offenders = fields.filter((f) => !validAttrIds.has(f.attributeId));
  if (offenders.length > 0) {
    throw new HttpError(
      400,
      `Algunos campos referencian attributeId que no pertenecen a la Entity: ${offenders
        .map((o) => o.attributeId)
        .join(', ')}`,
    );
  }
  // Detectar duplicados
  const seen = new Set<string>();
  for (const f of fields) {
    if (seen.has(f.attributeId)) {
      throw new HttpError(400, `attributeId duplicado en fields: ${f.attributeId}`);
    }
    seen.add(f.attributeId);
  }
}

async function assertUniqueNameWithinEntity(
  store: MetadataStore,
  entityId: string,
  name: string,
  excludeFormId: string | null,
): Promise<void> {
  const siblings = await store.findChildren(entityId);
  const conflict = siblings.find(
    (r) =>
      r.ObjectType === OBJECT_TYPE.FormDefinition &&
      r.ObjectName === name &&
      r.IdObject !== excludeFormId,
  );
  if (conflict) {
    throw new HttpError(409, `Ya existe un FormDefinition con el nombre "${name}" en esta Entity.`);
  }
}
