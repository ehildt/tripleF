import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

const KnowledgePassageSchema = z.strictObject({
  url: z.url().max(2048),
  title: z.string().max(512).optional(),
  domain: z.string().trim().min(1).max(256),
  content: z.string().max(65_536),
  score: z.number().finite().optional(),
  chunkIndex: z.number().int().nonnegative().optional(),
  chunkCount: z.number().int().positive().optional(),
});

const KnowledgeDocumentSchema = z.strictObject({
  url: z.url().max(2048),
  title: z.string().max(512).optional(),
  domain: z.string().trim().min(1).max(256),
  content: z.string().max(65_536),
  fromChunk: z.number().int().nonnegative(),
  toChunk: z.number().int().nonnegative(),
  hasMore: z.boolean(),
});

/** Bounded knowledge-base passages and document windows with continuation metadata. */
export const KnowledgeResultSchema = z.strictObject({
  passages: z.array(KnowledgePassageSchema).max(64),
  documents: z.array(KnowledgeDocumentSchema).max(16),
});

/** Exact-version descriptor for knowledge retrieval handoffs. */
export const KnowledgeResultDataDescriptor = {
  dataType: 'knowledge.result',
  schemaVersion: 1,
  schema: KnowledgeResultSchema,
} as const satisfies DomainDataDescriptor<typeof KnowledgeResultSchema>;

/** Validated encyclopedia output containing serializable source text and references. */
export type KnowledgeResult = z.infer<typeof KnowledgeResultSchema>;
