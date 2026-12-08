import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

const ObsidianNoteResultSchema = z.strictObject({
  path: z.string().trim().min(1).max(1024),
  operation: z.enum(['read', 'create', 'update', 'delete', 'open']),
});

/** Serializable vault outcome produced without exposing note revisions or raw responses. */
export const ObsidianResultSchema = z.strictObject({
  status: z.enum(['completed', 'no_action', 'clarification']),
  notes: z.array(ObsidianNoteResultSchema).max(64),
  clarification: z.string().trim().min(1).max(4000).optional(),
  workingNotePath: z.string().trim().min(1).max(1024).optional(),
  conversationFolder: z.string().trim().min(1).max(1024).optional(),
});

/** Exact-version descriptor for explicit or reactive Obsidian handoffs. */
export const ObsidianResultDataDescriptor = {
  dataType: 'obsidian.result',
  schemaVersion: 1,
  schema: ObsidianResultSchema,
} as const satisfies DomainDataDescriptor<typeof ObsidianResultSchema>;

/** Validated Obsidian outcome with bounded paths and user-facing clarification. */
export type ObsidianResult = z.infer<typeof ObsidianResultSchema>;
