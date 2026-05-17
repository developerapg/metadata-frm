import { create } from 'zustand';
import type { FormDetail, FormFieldOverrides } from '../types/form';

export type FormMode = 'crud' | 'list';

/**
 * Campo en el canvas — referencia un Attribute por UUID + overrides de UI.
 * Los overrides se persisten en FormDefinition.Content.fields[i] (Fase 7).
 */
export interface CanvasField extends FormFieldOverrides {
  attributeId: string;
}

interface DesignerState {
  /** UUID de la entidad cargada. Cambiarla reinicia canvas/form. */
  entityId: string | null;
  /** UUID del FormDefinition en edición. null = borrador nuevo no guardado. */
  formId: string | null;
  /** Nombre del form (obligatorio para guardar). */
  formName: string;
  mode: FormMode;
  canvasFields: CanvasField[];
  selectedFieldId: string | null;
  treeOpen: boolean;
  /** true cuando hay cambios sin guardar respecto al snapshot persistido. */
  dirty: boolean;

  setEntity: (id: string | null) => void;
  setFormName: (name: string) => void;
  setMode: (m: FormMode) => void;
  addField: (attributeId: string) => void;
  removeField: (attributeId: string) => void;
  reorderFields: (from: number, to: number) => void;
  selectField: (id: string | null) => void;
  updateFieldOverrides: (attributeId: string, patch: Partial<FormFieldOverrides>) => void;

  /** Inicializa un borrador nuevo para una entidad (mode crud por defecto). */
  newDraft: (entityId: string, defaults?: { mode?: FormMode; name?: string }) => void;
  /** Hidrata el store desde un FormDetail recuperado del backend. */
  loadForm: (detail: FormDetail) => void;
  /** Marca el estado actual como persistido (limpia dirty + actualiza formId). */
  markSaved: (formId: string) => void;
  clear: () => void;
  toggleTree: () => void;
}

export const useDesigner = create<DesignerState>((set) => ({
  entityId: null,
  formId: null,
  formName: '',
  mode: 'crud',
  canvasFields: [],
  selectedFieldId: null,
  treeOpen: true,
  dirty: false,

  setEntity: (id) =>
    set((s) =>
      s.entityId === id
        ? s
        : {
            entityId: id,
            formId: null,
            formName: '',
            canvasFields: [],
            selectedFieldId: null,
            dirty: false,
          },
    ),
  setFormName: (name) => set({ formName: name, dirty: true }),
  setMode: (mode) => set({ mode, dirty: true }),
  addField: (attributeId) =>
    set((s) =>
      s.canvasFields.some((f) => f.attributeId === attributeId)
        ? s
        : {
            canvasFields: [...s.canvasFields, { attributeId }],
            dirty: true,
          },
    ),
  removeField: (attributeId) =>
    set((s) => ({
      canvasFields: s.canvasFields.filter((f) => f.attributeId !== attributeId),
      selectedFieldId: s.selectedFieldId === attributeId ? null : s.selectedFieldId,
      dirty: true,
    })),
  reorderFields: (from, to) =>
    set((s) => {
      if (
        from === to ||
        from < 0 ||
        to < 0 ||
        from >= s.canvasFields.length ||
        to >= s.canvasFields.length
      )
        return s;
      const next = [...s.canvasFields];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved!);
      return { canvasFields: next, dirty: true };
    }),
  selectField: (id) => set({ selectedFieldId: id }),
  updateFieldOverrides: (attributeId, patch) =>
    set((s) => ({
      canvasFields: s.canvasFields.map((f) => {
        if (f.attributeId !== attributeId) return f;
        const next = { ...f, ...patch };
        // Limpiar strings vacíos para no persistir basura
        (['label', 'placeholder', 'helpText', 'xPath'] as const).forEach((k) => {
          if (typeof next[k] === 'string' && (next[k] as string).trim() === '') {
            delete (next as Record<string, unknown>)[k];
          }
        });
        if (patch.validations) {
          const v = { ...(f.validations ?? {}), ...patch.validations };
          if (v.minLength === undefined && v.maxLength === undefined) {
            delete (next as Record<string, unknown>).validations;
          } else {
            next.validations = v;
          }
        }
        return next;
      }),
      dirty: true,
    })),

  newDraft: (entityId, defaults) =>
    set({
      entityId,
      formId: null,
      formName: defaults?.name ?? '',
      mode: defaults?.mode ?? 'crud',
      canvasFields: [],
      selectedFieldId: null,
      dirty: false,
    }),

  loadForm: (detail) =>
    set({
      entityId: detail.entityId,
      formId: detail.id,
      formName: detail.name,
      mode: detail.mode,
      canvasFields: detail.fields.map((f) => ({ ...f })),
      selectedFieldId: null,
      dirty: false,
    }),

  markSaved: (formId) => set({ formId, dirty: false }),
  clear: () =>
    set({
      formId: null,
      formName: '',
      canvasFields: [],
      selectedFieldId: null,
      dirty: false,
    }),
  toggleTree: () => set((s) => ({ treeOpen: !s.treeOpen })),
}));
