import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';
import { TemplateNameSchema } from '../harness/intent.schema.js';

/** Final response produced once by the primary Assistant composition call. */
export const AssistantResponseSchema = z.strictObject({
  /** Primary response template selected by the harness. */
  template: TemplateNameSchema,
  /** Final textual content, or serialized structured response content. */
  content: z.string().max(256_000),
  /** Optional JSON-compatible structured response consumed by the dashboard. */
  data: z.json().optional(),
});

/** Versioned descriptor for the primary Assistant's final response. */
export const AssistantResponseDataDescriptor = {
  dataType: 'assistant.response',
  schemaVersion: 1,
  schema: AssistantResponseSchema,
} as const satisfies DomainDataDescriptor<typeof AssistantResponseSchema>;

/** Validated final Assistant response containing text and optional JSON data. */
export type AssistantResponse = z.infer<typeof AssistantResponseSchema>;
