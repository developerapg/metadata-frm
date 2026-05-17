export type FormMode = 'crud' | 'list';

export interface FormFieldOverrides {
  label?: string;
  placeholder?: string;
  helpText?: string;
  required?: boolean;
  validations?: { minLength?: number; maxLength?: number };
  /** xPath libre — reservado para navegación futura, sin semántica en MVP. */
  xPath?: string;
}

export interface FormFieldEntry extends FormFieldOverrides {
  attributeId: string;
}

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
