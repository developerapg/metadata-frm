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
import { PropertiesPanel, PropertiesPanelCollapsed } from './PropertiesPanel';
import { ManageFormsModal } from './ManageFormsModal';
import { useUI } from '../../stores/ui';
import { useDirtyGuard } from '../../stores/dirtyGuard';
import { Skeleton } from '../../components/Skeleton';
import { ConfirmModal } from '../../components/ConfirmModal';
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

  const propsPanelOpen = useUI((s) => s.propsPanelOpen);
  const togglePropsPanel = useUI((s) => s.togglePropsPanel);
  const requestGuard = useDirtyGuard((s) => s.request);

  const [deleteFormConfirm, setDeleteFormConfirm] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);

  const guardedChangeEntity = (next: string | null) => {
    if (dirty) {
      requestGuard({
        title: 'Cambios sin guardar',
        message: 'Cambiar de entidad descarta el formulario en edición.',
        onConfirm: () => setEntity(next),
      });
      return;
    }
    setEntity(next);
  };

  const guardedChangeForm = (value: string) => {
    if (value === '__manage') {
      // Abrir modal de gestión — no toca el form actualmente abierto.
      setManageOpen(true);
      return;
    }
    const apply = () => {
      if (!entity) return;
      if (value === '__new') {
        newDraft(entity.id);
        setLoadingFormId(null);
      } else {
        setLoadingFormId(value);
      }
    };
    if (dirty) {
      requestGuard({
        title: 'Cambios sin guardar',
        message: 'Cambiar de formulario descarta los cambios actuales.',
        onConfirm: apply,
      });
      return;
    }
    apply();
  };

  const handleAfterDelete = (deletedIds: Set<string>) => {
    if (formId && deletedIds.has(formId) && entity) {
      newDraft(entity.id);
      setLoadingFormId(null);
    }
  };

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

  const onDeleteForm = () => {
    if (!active || !formId) return;
    setDeleteFormConfirm(true);
  };

  const confirmDeleteForm = async () => {
    setDeleteFormConfirm(false);
    if (!active || !formId) return;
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
        <select
          value={entityId ?? ''}
          onChange={(e) => guardedChangeEntity(e.target.value || null)}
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
              onChange={(e) => guardedChangeForm(e.target.value)}
              className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 focus:outline-none focus:border-accent"
              style={{ minWidth: 180 }}
              title="Form a editar"
            >
              <option value="__new">+ Nuevo formulario</option>
              {formsForEntity.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · v{f.version}
                </option>
              ))}
              {formsForEntity.length > 0 && (
                <option value="__manage">— Gestionar formularios… —</option>
              )}
            </select>

            <input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Nombre del form (requerido)"
              className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 placeholder:text-t3 focus:outline-none focus:border-accent"
              style={{ minWidth: 200 }}
            />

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

            {loadingFormId && formDetailQuery.isFetching ? (
              <div className="flex-1 bg-bg1 p-8 overflow-hidden">
                <div className={`${treeOpen && propsPanelOpen ? 'max-w-2xl' : 'max-w-3xl'} mx-auto flex flex-col gap-3`}>
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-[72px] w-full" />
                  ))}
                </div>
              </div>
            ) : (
              <Canvas
                fields={canvasFields}
                attributesById={attributesById}
                selectedId={selectedFieldId}
                onSelect={selectField}
                onRemove={removeField}
                onReorder={reorderFields}
                density={treeOpen && propsPanelOpen ? 'compact' : 'wide'}
              />
            )}

            {propsPanelOpen ? (
              <PropertiesPanel
                attr={selectedAttr}
                field={selectedField}
                onDeselect={() => selectField(null)}
                onCollapse={togglePropsPanel}
                onChange={(patch) =>
                  selectedField && updateFieldOverrides(selectedField.attributeId, patch)
                }
                onRemove={() => selectedField && removeField(selectedField.attributeId)}
              />
            ) : (
              <PropertiesPanelCollapsed onExpand={togglePropsPanel} />
            )}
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

      <ConfirmModal
        open={deleteFormConfirm}
        title="Eliminar formulario"
        message={`¿Eliminar el formulario "${formName}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        danger
        onConfirm={confirmDeleteForm}
        onCancel={() => setDeleteFormConfirm(false)}
      />

      {active && entity && (
        <ManageFormsModal
          open={manageOpen}
          onClose={() => setManageOpen(false)}
          connectionId={active.id}
          entityId={entity.id}
          entityName={entity.name}
          currentFormId={formId}
          onAfterDelete={handleAfterDelete}
        />
      )}
    </main>
  );
}
