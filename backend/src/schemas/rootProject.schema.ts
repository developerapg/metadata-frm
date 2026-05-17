import type { JSONSchemaType } from 'ajv';

/** Framework Conceptual v1.1 §5.1 — rootProject Content. */
export interface RootProjectContent {
  description?: string;
  version: number;
  tags?: string[];
}

export const rootProjectContentSchema: JSONSchemaType<RootProjectContent> = {
  type: 'object',
  required: ['version'],
  additionalProperties: false,
  properties: {
    description: { type: 'string', nullable: true },
    version: { type: 'integer', minimum: 1 },
    tags: {
      type: 'array',
      nullable: true,
      items: { type: 'string', minLength: 1 },
    },
  },
};
