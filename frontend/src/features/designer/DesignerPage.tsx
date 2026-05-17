import { useEffect, useMemo, useState } from 'react';
import { Btn } from '../../components/Btn';
import { Badge } from '../../components/Badge';
import { useConnections } from '../../api/connections';
import { useProjectEntities } from '../../api/projects';
import { useEntity } from '../../api/entities';
import {
  useFormsByEntity,
  useForm,
  useCreateForm,
  useUpdateForm,
  useDeleteForm,
} from '../../api/forms';
import { useDesigner } from '../../stores/designer';
import { AttributeTree, AttributeTreeCollapsed } from './AttributeTree';
import { Canvas } from './Canvas';
import { PreviewModal } from './PreviewModal';
import { PropertiesPanel } from './PropertiesPanel';
import type { SaveFormInput } from '../../types/form';

interface Props {
  onGoToHome: () => void;
  initialEntityId?: string | null;
}

export function DesignerPage({ onGoToHome, initialEntityId }: Props) {
  const { data: connections = [] } = useConnections();
  const active = connections.find((c) => c.isActive);
  const projectQuery = useProjectEntities(active?.id);

  const entityId = useDesigner((s) => s.entityId);
  const formId = useDesigner((s) => s.formId);
  const formName = useDesigner((s) => s.formName);
  const mode = useDesigner((s) => s.mode);
  const canvasFields = useDesigner((s) => s.canvasFields);
  const selectedFieldId = useDesigner((s) => s.selectedFieldId);
  const treeOpen = useDesigner((s) => s.treeOpen);
  const dirty = useDesigner((s) => s.dirty);

  const setEntity = useDesigner((s) => s.setEntity);
  const setFormName = useDesigner((s) => s.setFormName);
  const setMode = useDesigner((s) => s.setMode);
  const addField = useDesigner((s) => s.addField);
  const removeField = useDesigner((s) => s.removeField);
  const reorderFields = useDesigner((s) => s.reorderFields);
  const selectField = useDesigner((s) => s.selectField);
  const updateFieldOverrides = useDesigner((s) => s.updateFieldOverrides);
  const newDraft = useDesigner((s) => s.newDraft);
  const loadForm = useDesigner((s) => s.loadForm);
  const markSaved = useDesigner((s) => s.markSaved);
  const toggleTree = useDesigner((s) => s.toggleTree);

  const [previewOpen, setPreviewOpen] = useState(false);
  /** id solicitado para hidratar — null = borrador nuevo. */
  const [loadingFormId, setLoadingFormId] = useState<string | null>(null);

  // Entidad inicial desde Home
  useEffect(() => {
    if (initialEntityId && initialEntityId !== entityId) {
      setEntity(initialEntityId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEntityId]);

  const entityQuery = useEntity(active?.id, entityId ?? undefined);
  const entity = entityQuery.data;
  const formsQuery = useFormsByEntity(active?.id, entityId ?? undefined);
  const formDetailQuery = useForm(active?.id, loadingFormId ?? undefined);

  // Cuando se carga el detail, hidratar el store
  useEffect(() => {
    if (formDetailQuery.data && formDetailQuery.data.id === loadingFormId) {
      loadForm(formDetailQuery.data);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formDetailQuery.data?.id]);

  const attributesById = useMemo(() => {
    const m = new Map<string, NonNullable<typeof entity>['attributes'][number]>();
    entity?.attributes.forEach((a) => m.set(a.id, a));
    return m;
  }, [entity]);

  const inCanvas = useMemo(
    () => new Set(canvasFields.map((f) => f.attributeId)),
    [canvasFields],
  );

  const selectedField = canvasFields.find((f) => f.attributeId === selectedFieldId);
  const selectedAttr = selectedFieldId ? attributesById.get(selectedFieldId) : undefined;

  // Mutaciones
  const createMut = useCreateForm();
  const updateMut = useUpdateForm();
  const deleteMut = useDeleteForm();

  const canSave =
    !!entity &&
    !!active &&
    formName.trim().length > 0 &&
    canvasFields.length > 0 &&
    dirty;

  const onSave = async () => {
    if (!active || !entity) return;
    const input: SaveFormInput = {
      name: formName.trim(),
      entityId: entity.id,
      mode,
      fields: canvasFields,
    };
    try {
      if (formId) {
        const updated = await updateMut.mutateAsync({
          connectionId: active.id,
          formId,
          ...input,
        });
        markSaved(updated.id);
      } else {
        const created = await createMut.mutateAsync({ connectionId: active.id, ...input });
        markSaved(created.id);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo guardar');
    }
  };

  const onDeleteForm = async () => {
    if (!active || !formId) return;
    if (!confirm(`¿Eliminar el formulario "${formName}"?`)) return;
    try {
      await deleteMut.mutateAsync({ connectionId: active.id, formId });
      newDraft(entity!.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo eliminar');
    }
  };

  // ── Empty states ────────────────────────────────────────────────────────────
  if (!active) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <Badge variant="warn">Sin conexión activa</Badge>
          <h2 className="text-[16px] font-semibold text-t1">
            Activa una conexión para diseñar formularios
          </h2>
          <Btn label="← Volver a Inicio" variant="primary" onClick={onGoToHome} />
        </div>
      </main>
    );
  }

  const entities = projectQuery.data?.entities ?? [];

  if (!projectQuery.data?.ingested) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <Badge variant="warn">Sin ingesta</Badge>
          <h2 className="text-[16px] font-semibold text-t1">
            Necesitas ingestar el schema antes de diseñar
          </h2>
          <Btn label="← Volver a Inicio" variant="primary" onClick={onGoToHome} />
        </div>
      </main>
    );
  }

  const formsForEntity = formsQuery.data ?? [];

  return (
    <main className="flex-1 flex flex-col min-w-0">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-5 py-3 border-b border-border bg-bg2 flex-wrap">
        <Btn label="Inicio" icon="back" variant="ghost" size="sm" onClick={onGoToHome} />
        <span className="w-px h-4 bg-border" aria-hidden />

        <select
          value={entityId ?? ''}
          onChange={(e) => setEntity(e.target.value || null)}
          className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 focus:outline-none focus:border-accent"
          style={{ minWidth: 170 }}
        >
          <option value="">— Selecciona entidad —</option>
          {entities.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>

        {entity && (
          <>
            <span className="w-px h-4 bg-border" aria-hidden />
            <select
              value={formId ?? '__new'}
              onChange={(e) => {
                if (dirty && !confirm('Hay cambios sin guardar. ¿Descartar?')) return;
                if (e.target.value === '__new') {
                  newDraft(entity.id);
                  setLoadingFormId(null);
                } else {
                  setLoadingFormId(e.target.value);
                }
              }}
              className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 focus:outline-none focus:border-accent"
              style={{ minWidth: 180 }}
              title="Form a editar"
            >
              <option value="__new">+ Nuevo formulario</option>
              {formsForEntity.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · {f.mode} · v{f.version}
                </option>
              ))}
            </select>

            <input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Nombre del form (requerido)"
              className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 placeholder:text-t3 focus:outline-none focus:border-accent"
              style={{ minWidth: 200 }}
            />

            <div className="flex items-center bg-bg3 border border-border rounded-[4px] overflow-hidden">
              {(['crud', 'list'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-3 py-1 text-[12px] font-medium transition-colors ${
                    mode === m ? 'bg-accent-dim text-accent' : 'text-t2 hover:text-t1'
                  }`}
                >
                  {m === 'crud' ? 'CRUD' : 'List/Search'}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          {dirty && <Badge variant="warn">Cambios sin guardar</Badge>}
          {formId && (
            <Btn
              label="Eliminar"
              variant="ghost"
              size="sm"
              onClick={onDeleteForm}
              disabled={deleteMut.isPending}
            />
          )}
          <Btn
            label="Vista Previa"
            variant="ghost"
            size="sm"
            disabled={canvasFields.length === 0}
            onClick={() => setPreviewOpen(true)}
          />
          <Btn
            label={createMut.isPending || updateMut.isPending ? 'Guardando…' : 'Guardar'}
            variant="primary"
            size="sm"
            disabled={!canSave || createMut.isPending || updateMut.isPending}
            onClick={onSave}
          />
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 min-h-0 relative">
        {!entity ? (
          <main className="flex-1 flex items-center justify-center">
            <div className="text-t3 text-[13px]">
              {entityQuery.isLoading
                ? 'Cargando entidad…'
                : entityId
                  ? 'No se pudo cargar la entidad.'
                  : 'Selecciona una entidad para empezar.'}
            </div>
          </main>
        ) : (
          <>
            {treeOpen ? (
              <AttributeTree
                entity={entity}
                inCanvas={inCanvas}
                onAdd={(a) => {
                  addField(a.id);
                  selectField(a.id);
                }}
                onCollapse={toggleTree}
              />
            ) : (
              <AttributeTreeCollapsed onExpand={toggleTree} />
            )}

            <div className="flex-1 relative flex flex-col">
              <Canvas
                fields={canvasFields}
                attributesById={attributesById}
                selectedId={selectedFieldId}
                onSelect={selectField}
                onRemove={removeField}
                onReorder={reorderFields}
              />

              {selectedField && selectedAttr && (
                <PropertiesPanel
                  attr={selectedAttr}
                  field={selectedField}
                  onClose={() => selectField(null)}
                  onChange={(patch) => updateFieldOverrides(selectedField.attributeId, patch)}
                  onRemove={() => removeField(selectedField.attributeId)}
                />
              )}
            </div>
          </>
        )}
      </div>

      {entity && (
        <PreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          entityName={entity.name}
          mode={mode}
          fields={canvasFields}
          attributesById={attributesById}
        />
      )}
    </main>
  );
}
