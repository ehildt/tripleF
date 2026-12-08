import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

/** Normal textual output produced by primary Assistant conversation work. */
export const AssistantMessageSchema = z.strictObject({
  /** User-visible message content. */
  message: z.string().min(1).max(128_000),
});

/** Versioned descriptor for normal textual Assistant messages. */
export const AssistantMessageDataDescriptor = {
  dataType: 'assistant.message',
  schemaVersion: 1,
  schema: AssistantMessageSchema,
} as const satisfies DomainDataDescriptor<typeof AssistantMessageSchema>;

/** Validated normal textual output produced by Assistant. */
export type AssistantMessage = z.infer<typeof AssistantMessageSchema>;
