import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

const MemoryFactSchema = z.strictObject({
  id: z.string().trim().min(1).max(256),
  text: z.string().trim().min(1).max(16_384),
  score: z.number().finite().optional(),
  path: z.string().trim().min(1).max(512).optional(),
  createdAt: z.string().max(128).optional(),
});

const MemoryMutationSchema = z.strictObject({
  operation: z.enum(['partition-delete', 'cognition-delete', 'cognition-forget']),
  recordId: z.string().trim().min(1).max(256).optional(),
  status: z.literal('completed'),
});

/** Bounded recalled facts and explicit mutation outcomes from the memory worker. */
export const MemoryResultSchema = z.strictObject({
  facts: z.array(MemoryFactSchema).max(64),
  mutations: z.array(MemoryMutationSchema).max(32),
});

/** Exact-version descriptor for memory recall and mutation handoffs. */
export const MemoryResultDataDescriptor = {
  dataType: 'memory.result',
  schemaVersion: 1,
  schema: MemoryResultSchema,
} as const satisfies DomainDataDescriptor<typeof MemoryResultSchema>;

/** Validated memory output without internal service clients or runtime scope objects. */
export type MemoryResult = z.infer<typeof MemoryResultSchema>;
