import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

/** Public vault operations that the server can map to domain-owned tools. */
export const OBSIDIAN_OPERATIONS = ['read', 'create', 'update', 'delete', 'open'] as const;

/** Requested Obsidian operation; destructive delete remains explicit-only. */
export const ObsidianOperationSchema = z.enum(OBSIDIAN_OPERATIONS);

/**
 * Typed task data for one explicit Obsidian unit. The self-contained natural
 * language task remains on the execution unit; this input grants only the
 * listed operation categories after server-side compilation.
 */
export const ObsidianTaskSchema = z.strictObject({
  /** Unique operation categories requested by the user for this vault unit. */
  operations: z
    .array(ObsidianOperationSchema)
    .min(1)
    .max(OBSIDIAN_OPERATIONS.length)
    .refine((operations) => new Set(operations).size === operations.length, 'Obsidian task operations must be unique'),
});

/** Exact-version descriptor for explicit Obsidian execution-unit input. */
export const ObsidianTaskDataDescriptor = {
  dataType: 'obsidian.task',
  schemaVersion: 1,
  schema: ObsidianTaskSchema,
} as const satisfies DomainDataDescriptor<typeof ObsidianTaskSchema>;

/** Requested public vault operation category. */
export type ObsidianOperation = z.infer<typeof ObsidianOperationSchema>;
/** Validated operation grants for one explicit Obsidian execution unit. */
export type ObsidianTask = z.infer<typeof ObsidianTaskSchema>;
