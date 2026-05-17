import Ajv, { type ValidateFunction, type ErrorObject } from 'ajv';
import addFormats from 'ajv-formats';
import { rootProjectContentSchema, type RootProjectContent } from './rootProject.schema.js';
import { entityContentSchema, type EntityContent } from './entity.schema.js';
import {
  attributeContentSchema,
  type AttributeContent,
  type AttributeConstraints,
} from './attribute.schema.js';
import {
  formDefinitionContentSchema,
  type FormDefinitionContent,
  type FormFieldEntry,
  type FormMode,
} from './formDefinition.schema.js';

const ajv = new Ajv({ allErrors: true, removeAdditional: false, useDefaults: false });
addFormats(ajv);

export const validators = {
  rootProject: ajv.compile(rootProjectContentSchema) as ValidateFunction<RootProjectContent>,
  Entity: ajv.compile(entityContentSchema) as ValidateFunction<EntityContent>,
  Attribute: ajv.compile(attributeContentSchema) as ValidateFunction<AttributeContent>,
  FormDefinition: ajv.compile(formDefinitionContentSchema) as ValidateFunction<FormDefinitionContent>,
} as const;

export type ArtifactKind = keyof typeof validators;

export class ArtifactValidationError extends Error {
  constructor(
    public readonly kind: ArtifactKind,
    public readonly errors: ErrorObject[] | null | undefined,
  ) {
    super(`Invalid ${kind} content: ${ajv.errorsText(errors ?? null)}`);
    this.name = 'ArtifactValidationError';
  }
}

export function validateArtifact(kind: ArtifactKind, content: unknown): void {
  const v = validators[kind];
  if (!v(content)) throw new ArtifactValidationError(kind, v.errors);
}

export {
  OBJECT_TYPE,
  OBJECT_TYPE_NAME,
  LOGICAL_DATA_TYPES,
  CARDINALITIES,
  type ObjectTypeCode,
  type LogicalDataType,
  type Cardinality,
} from './common.js';
export type {
  RootProjectContent,
  EntityContent,
  AttributeContent,
  AttributeConstraints,
  FormDefinitionContent,
  FormFieldEntry,
  FormMode,
};
export { FORM_MODES } from './formDefinition.schema.js';
export type { Relation } from './entity.schema.js';
