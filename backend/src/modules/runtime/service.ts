import type {
  ConnectionConfig,
  DatabaseAdapter,
  Filter,
  PrimaryKey,
  Row,
} from '../../db/adapter.js';
import { SqlError } from '../../db/adapter.js';
import { MetadataStore } from '../../db/metadata-store.js';
import { ConnectionsService, HttpError } from '../connections/service.js';
import {
  OBJECT_TYPE,
  type AttributeContent,
  type EntityContent,
  type FormDefinitionContent,
  type FormFieldEntry,
  type LogicalDataType,
} from '../../schemas/index.js';
import { AuditRepository } from './auditRepository.js';

// ── Tipos compartidos con la UI ─────────────────────────────────────────────

export interface RuntimeColumn {
  name: string;
  source: string;
  dataType: LogicalDataType;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  label?: string;
}

/** Versión enriquecida usada en el formulario de edición (incluye overrides y FK refs). */
export interface RuntimeFormColumn extends RuntimeColumn {
  /** UUID del Attribute que esta columna representa (necesario para llamar /fk-options). */
  attributeId: string;
  required: boolean;
  unique: boolean;
  /** Mensajes de override del FormFieldEntry. */
  placeholder?: string;
  helpText?: string;
  validations?: FormFieldEntry['validations'];
  /** FK target — Entity UUID al que apunta esta columna (resuelto desde Entity.relations). */
  fkTargetEntityId?: string;
}

export interface RuntimeFormDescriptor {
  formId: string;
  formName: string;
  formMode: 'crud' | 'list';
  entityId: string;
  entityName: string;
  physicalTable: string;
  pkColumns: string[];
  columns: RuntimeFormColumn[];
}

export interface RuntimeListResult {
  formId: string;
  formName: string;
  formMode: 'crud' | 'list';
  entityId: string;
  entityName: string;
  physicalTable: string;
  pkColumns: string[];
  columns: RuntimeColumn[];
  rows: Row[];
  total: number;
  page: number;
  pageSize: number;
}

export interface RuntimeListInput {
  filters?: Filter[];
  page?: number;
  pageSize?: number;
}

export interface FkOption {
  /** Valor de la PK (lo que se persiste en la columna FK). */
  value: unknown;
  /** Etiqueta legible elegida por la convención automática. */
  label: string;
}

const ALLOWED_OPS = new Set([
  '=', '<>', '<', '<=', '>', '>=',
  'LIKE', 'ILIKE', 'IN', 'IS NULL', 'IS NOT NULL',
]);

/** Convención automática de FK display (Fase 9). Override explícito llegará después. */
const DISPLAY_CANDIDATES = ['name', 'title', 'label', 'display_name', 'email', 'code', 'username'];

export class RuntimeService {
  constructor(
    private readonly connections: ConnectionsService,
    private readonly adapter: DatabaseAdapter,
    private readonly audit: AuditRepository,
  ) {}

  // ── List ──────────────────────────────────────────────────────────────────

  async list(
    connectionId: number,
    formId: string,
    input: RuntimeListInput,
  ): Promise<RuntimeListResult> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const ctx = await this.loadFormContext(cfg, formId);

    const validSources = new Set(ctx.attributes.map((a) => a.metadata.source));
    const filters: Filter[] = (input.filters ?? []).map((f) => {
      if (!ALLOWED_OPS.has(f.op)) {
        throw new HttpError(400, `Operador no permitido: ${f.op}`);
      }
      if (!validSources.has(f.column)) {
        throw new HttpError(
          400,
          `Filtro sobre columna desconocida "${f.column}" para la entity ${ctx.entity.name}.`,
        );
      }
      return f;
    });

    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.max(1, Math.min(200, input.pageSize ?? 25));

    const columns = resolveListColumns(ctx.form, ctx.attrIdToContent, ctx.attributes);

    try {
      const result = await this.adapter.select(cfg, ctx.entity.source, filters, { page, pageSize });
      return {
        formId,
        formName: ctx.form.name,
        formMode: ctx.form.mode,
        entityId: ctx.entityId,
        entityName: ctx.entity.name,
        physicalTable: ctx.entity.source,
        pkColumns: ctx.pkColumns,
        columns,
        rows: result.rows,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
      };
    } catch (err) {
      if (err instanceof SqlError) throw new HttpError(400, err.userMessage);
      throw err;
    }
  }

  // ── Form descriptor (para Edit/New) ──────────────────────────────────────

  async getFormDescriptor(connectionId: number, formId: string): Promise<RuntimeFormDescriptor> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const ctx = await this.loadFormContext(cfg, formId);
    const columns = resolveFormColumns(ctx);
    return {
      formId,
      formName: ctx.form.name,
      formMode: ctx.form.mode,
      entityId: ctx.entityId,
      entityName: ctx.entity.name,
      physicalTable: ctx.entity.source,
      pkColumns: ctx.pkColumns,
      columns,
    };
  }

  // ── Read single record ────────────────────────────────────────────────────

  async getRecord(
    connectionId: number,
    formId: string,
    pkValuesQuery: Record<string, string>,
  ): Promise<{ descriptor: RuntimeFormDescriptor; row: Row }> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const ctx = await this.loadFormContext(cfg, formId);
    const pk = coercePk(pkValuesQuery, ctx);

    try {
      const row = await this.adapter.selectByPk(cfg, ctx.entity.source, pk);
      if (!row) throw new HttpError(404, 'Registro no encontrado.');
      return {
        descriptor: {
          formId,
          formName: ctx.form.name,
          formMode: ctx.form.mode,
          entityId: ctx.entityId,
          entityName: ctx.entity.name,
          physicalTable: ctx.entity.source,
          pkColumns: ctx.pkColumns,
          columns: resolveFormColumns(ctx),
        },
        row,
      };
    } catch (err) {
      if (err instanceof HttpError) throw err;
      if (err instanceof SqlError) throw new HttpError(400, err.userMessage);
      throw err;
    }
  }

  // ── CRUD writes ───────────────────────────────────────────────────────────

  async create(
    connectionId: number,
    formId: string,
    data: Row,
  ): Promise<Row> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const ctx = await this.loadFormContext(cfg, formId);
    const clean = filterDataToColumns(data, ctx);
    try {
      const inserted = await this.adapter.insert(cfg, ctx.entity.source, clean);
      this.audit.record({
        connectionId,
        formId,
        entityId: ctx.entityId,
        physicalTable: ctx.entity.source,
        operation: 'insert',
        pk: extractPk(inserted, ctx.pkColumns),
        success: true,
      });
      return inserted;
    } catch (err) {
      const msg = err instanceof SqlError ? err.userMessage : err instanceof Error ? err.message : 'Error';
      this.audit.record({
        connectionId,
        formId,
        entityId: ctx.entityId,
        physicalTable: ctx.entity.source,
        operation: 'insert',
        success: false,
        errorMessage: msg,
      });
      if (err instanceof SqlError) throw new HttpError(400, err.userMessage);
      throw err;
    }
  }

  async update(
    connectionId: number,
    formId: string,
    pkValuesQuery: Record<string, string>,
    data: Row,
  ): Promise<Row> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const ctx = await this.loadFormContext(cfg, formId);
    const pk = coercePk(pkValuesQuery, ctx);
    const clean = filterDataToColumns(data, ctx, /*excludePk*/ true);
    try {
      const updated = await this.adapter.update(cfg, ctx.entity.source, pk, clean);
      this.audit.record({
        connectionId,
        formId,
        entityId: ctx.entityId,
        physicalTable: ctx.entity.source,
        operation: 'update',
        pk,
        success: true,
      });
      return updated;
    } catch (err) {
      const msg = err instanceof SqlError ? err.userMessage : err instanceof Error ? err.message : 'Error';
      this.audit.record({
        connectionId,
        formId,
        entityId: ctx.entityId,
        physicalTable: ctx.entity.source,
        operation: 'update',
        pk,
        success: false,
        errorMessage: msg,
      });
      if (err instanceof SqlError) throw new HttpError(400, err.userMessage);
      throw err;
    }
  }

  async delete(
    connectionId: number,
    formId: string,
    pkValuesQuery: Record<string, string>,
  ): Promise<void> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const ctx = await this.loadFormContext(cfg, formId);
    const pk = coercePk(pkValuesQuery, ctx);
    try {
      await this.adapter.delete(cfg, ctx.entity.source, pk);
      this.audit.record({
        connectionId,
        formId,
        entityId: ctx.entityId,
        physicalTable: ctx.entity.source,
        operation: 'delete',
        pk,
        success: true,
      });
    } catch (err) {
      const msg = err instanceof SqlError ? err.userMessage : err instanceof Error ? err.message : 'Error';
      this.audit.record({
        connectionId,
        formId,
        entityId: ctx.entityId,
        physicalTable: ctx.entity.source,
        operation: 'delete',
        pk,
        success: false,
        errorMessage: msg,
      });
      if (err instanceof SqlError) throw new HttpError(400, err.userMessage);
      throw err;
    }
  }

  // ── FK options ────────────────────────────────────────────────────────────

  /**
   * Devuelve opciones para poblar un select de FK. Resolve la entidad destino
   * vía Entity.relations[].relatedEntity (que apunta a otra Entity por UUID).
   *
   * Convención de label automática (Fase 9): la primera columna existente entre
   * `name | title | label | display_name | email | code | username`. Si ninguna
   * existe, la PK.
   */
  async fkOptions(
    connectionId: number,
    formId: string,
    attributeId: string,
    search: string | undefined,
  ): Promise<FkOption[]> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const ctx = await this.loadFormContext(cfg, formId);

    const sourceAttr = ctx.attrIdToContent.get(attributeId);
    if (!sourceAttr) throw new HttpError(404, 'Attribute no pertenece al form.');
    if (!sourceAttr.content.metadata.isForeignKey) {
      throw new HttpError(400, 'El attribute no es una FK.');
    }

    // Buscar la Relation en la Entity padre que implemente este attribute
    const relation = (ctx.entity.relations ?? []).find(
      (r) => r.relatedAttribute === attributeId || r.id === sourceAttr.content.metadata.foreignKeyRef,
    );
    if (!relation) {
      throw new HttpError(404, 'No se encontró la Relation correspondiente a este FK.');
    }

    // Cargar la Entity destino + sus attributes
    const store = new MetadataStore(cfg);
    let targetEntity: EntityContent;
    let targetAttrs: AttributeContent[];
    let targetPkAttr: AttributeContent | undefined;
    try {
      const row = await store.findById(relation.relatedEntity);
      if (!row || row.ObjectType !== OBJECT_TYPE.Entity) {
        throw new HttpError(404, 'Entity destino de la FK no encontrada.');
      }
      targetEntity = row.Content as EntityContent;
      const children = await store.findChildren(relation.relatedEntity);
      targetAttrs = children
        .filter((r) => r.ObjectType === OBJECT_TYPE.attribute)
        .map((r) => r.Content as AttributeContent);
      targetPkAttr = targetAttrs.find((a) => a.metadata.isPrimaryKey);
    } finally {
      await store.close();
    }

    if (!targetPkAttr) {
      throw new HttpError(400, 'La entidad destino no tiene PK simple (no soportado en MVP).');
    }
    const pkColumn = targetPkAttr.metadata.source;
    const labelColumn = pickDisplayColumn(targetAttrs) ?? pkColumn;

    const filters: Filter[] = [];
    if (search && search.trim() && labelColumn !== pkColumn) {
      filters.push({ column: labelColumn, op: 'ILIKE', value: `%${search.trim()}%` });
    }

    try {
      const result = await this.adapter.select(cfg, targetEntity.source, filters, {
        page: 1,
        pageSize: 50,
      });
      return result.rows.map((row) => ({
        value: row[pkColumn],
        label: row[labelColumn] != null ? String(row[labelColumn]) : String(row[pkColumn]),
      }));
    } catch (err) {
      if (err instanceof SqlError) throw new HttpError(400, err.userMessage);
      throw err;
    }
  }

  // ── Carga compartida ─────────────────────────────────────────────────────

  private async loadFormContext(cfg: ConnectionConfig, formId: string): Promise<FormContext> {
    const store = new MetadataStore(cfg);
    try {
      const formRow = await store.findById(formId);
      if (!formRow || formRow.ObjectType !== OBJECT_TYPE.FormDefinition) {
        throw new HttpError(404, `FormDefinition ${formId} no encontrado`);
      }
      const form = formRow.Content as FormDefinitionContent;
      const entityId = form.entity;

      const entityRow = await store.findById(entityId);
      if (!entityRow || entityRow.ObjectType !== OBJECT_TYPE.Entity) {
        throw new HttpError(404, `Entity ${entityId} no encontrada`);
      }
      const entity = entityRow.Content as EntityContent;

      const children = await store.findChildren(entityId);
      const attrRows = children.filter((r) => r.ObjectType === OBJECT_TYPE.attribute);
      const attributes = attrRows.map((r) => r.Content as AttributeContent);
      const attrIdToContent = new Map(
        attrRows.map((r) => [r.IdObject, { id: r.IdObject, content: r.Content as AttributeContent }]),
      );
      const pkColumns = attributes
        .filter((a) => a.metadata.isPrimaryKey)
        .map((a) => a.metadata.source);

      return { form, entity, entityId, attributes, attrIdToContent, pkColumns };
    } finally {
      await store.close();
    }
  }
}

// ── Helpers ─────────────────────────────────────────────────────────────────

interface FormContext {
  form: FormDefinitionContent;
  entity: EntityContent;
  entityId: string;
  attributes: AttributeContent[];
  attrIdToContent: Map<string, { id: string; content: AttributeContent }>;
  pkColumns: string[];
}

function resolveListColumns(
  form: FormDefinitionContent,
  attrIdToContent: Map<string, { id: string; content: AttributeContent }>,
  attrs: AttributeContent[],
): RuntimeColumn[] {
  // Forms unificados: las columnas del listado son los fields del form.
  // Si el form no tiene fields (caso degenerado o legacy), caer a PK + primeros 5 atributos.
  if (form.fields.length > 0) {
    const cols = form.fields
      .map((f): RuntimeColumn | null => {
        const a = attrIdToContent.get(f.attributeId);
        if (!a) return null;
        return {
          name: a.content.name,
          source: a.content.metadata.source,
          dataType: a.content.dataType,
          isPrimaryKey: a.content.metadata.isPrimaryKey,
          isForeignKey: a.content.metadata.isForeignKey,
          ...(f.label ? { label: f.label } : {}),
        };
      })
      .filter((c): c is RuntimeColumn => c !== null);
    if (cols.length > 0) return cols;
  }
  const pk = attrs.filter((a) => a.metadata.isPrimaryKey);
  const rest = attrs.filter((a) => !a.metadata.isPrimaryKey).slice(0, 5);
  return [...pk, ...rest].map((a) => ({
    name: a.name,
    source: a.metadata.source,
    dataType: a.dataType,
    isPrimaryKey: a.metadata.isPrimaryKey,
    isForeignKey: a.metadata.isForeignKey,
  }));
}

function resolveFormColumns(ctx: FormContext): RuntimeFormColumn[] {
  const cols = ctx.form.fields
    .map((f): RuntimeFormColumn | null => {
      const a = ctx.attrIdToContent.get(f.attributeId);
      if (!a) return null;
      const content = a.content;
      const rel = (ctx.entity.relations ?? []).find(
        (r) => r.relatedAttribute === a.id || r.id === content.metadata.foreignKeyRef,
      );
      const col: RuntimeFormColumn = {
        attributeId: a.id,
        name: content.name,
        source: content.metadata.source,
        dataType: content.dataType,
        isPrimaryKey: content.metadata.isPrimaryKey,
        isForeignKey: content.metadata.isForeignKey,
        required: f.required ?? content.required,
        unique: content.unique,
      };
      if (f.label) col.label = f.label;
      if (f.placeholder) col.placeholder = f.placeholder;
      if (f.helpText) col.helpText = f.helpText;
      if (f.validations) col.validations = f.validations;
      if (rel) col.fkTargetEntityId = rel.relatedEntity;
      return col;
    })
    .filter((c): c is RuntimeFormColumn => c !== null);

  // Si la PK no está en fields[] del form, añadirla read-only adelante para que el edit
  // pueda mostrarla.
  for (const [id, entry] of ctx.attrIdToContent.entries()) {
    const a = entry.content;
    if (a.metadata.isPrimaryKey && !cols.find((c) => c.source === a.metadata.source)) {
      cols.unshift({
        attributeId: id,
        name: a.name,
        source: a.metadata.source,
        dataType: a.dataType,
        isPrimaryKey: true,
        isForeignKey: false,
        required: a.required,
        unique: a.unique,
      });
    }
  }

  return cols;
}

function coercePk(pkValuesQuery: Record<string, string>, ctx: FormContext): PrimaryKey {
  const pk: PrimaryKey = {};
  for (const col of ctx.pkColumns) {
    if (!(col in pkValuesQuery)) {
      throw new HttpError(400, `Falta valor de PK "${col}".`);
    }
    const raw = pkValuesQuery[col]!;
    const attr = ctx.attributes.find((a) => a.metadata.source === col)!;
    pk[col] = coerceByDataType(raw, attr.dataType);
  }
  return pk;
}

function coerceByDataType(raw: string, dt: LogicalDataType): unknown {
  switch (dt) {
    case 'integer':
      return Number.parseInt(raw, 10);
    case 'decimal':
      return Number.parseFloat(raw);
    case 'boolean':
      return raw === 'true' || raw === '1';
    default:
      return raw;
  }
}

function filterDataToColumns(
  data: Row,
  ctx: FormContext,
  excludePk = false,
): Row {
  const out: Row = {};
  // Solo permitir columnas que están en el form O son PK (en create).
  const allowed = new Set<string>();
  for (const f of ctx.form.fields) {
    const a = ctx.attrIdToContent.get(f.attributeId);
    if (a) allowed.add(a.content.metadata.source);
  }
  if (!excludePk) {
    for (const a of ctx.attributes) {
      if (a.metadata.isPrimaryKey) allowed.add(a.metadata.source);
    }
  }
  for (const [k, v] of Object.entries(data)) {
    if (!allowed.has(k)) continue;
    if (excludePk && ctx.pkColumns.includes(k)) continue;
    // Convertir '' → null para campos no string que vienen vacíos del form
    const attr = ctx.attributes.find((a) => a.metadata.source === k);
    if (v === '' && attr && attr.dataType !== 'string') {
      out[k] = null;
    } else {
      out[k] = v;
    }
  }
  return out;
}

function extractPk(row: Row, pkColumns: string[]): PrimaryKey {
  const pk: PrimaryKey = {};
  for (const c of pkColumns) pk[c] = row[c];
  return pk;
}

function pickDisplayColumn(attrs: AttributeContent[]): string | undefined {
  const sources = new Set(attrs.map((a) => a.metadata.source));
  for (const candidate of DISPLAY_CANDIDATES) {
    if (sources.has(candidate)) return candidate;
  }
  return undefined;
}
