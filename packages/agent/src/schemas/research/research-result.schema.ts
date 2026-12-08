import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

const ResearchSourceSchema = z.strictObject({
  url: z.url().max(2048).optional(),
  title: z.string().max(512).optional(),
  snippet: z.string().max(8000).optional(),
  content: z.string().max(65_536).optional(),
  source: z.string().max(256).optional(),
  publishedAt: z.string().max(128).optional(),
  imageUrl: z.url().max(2048).optional(),
});

/** Compact research output containing bounded sources and fetched content. */
export const ResearchResultSchema = z.strictObject({
  sources: z.array(ResearchSourceSchema).max(64),
});

/** Exact-version descriptor for research handoffs and compatible consumers. */
export const ResearchResultDataDescriptor = {
  dataType: 'research.result',
  schemaVersion: 1,
  schema: ResearchResultSchema,
} as const satisfies DomainDataDescriptor<typeof ResearchResultSchema>;

/** Validated research sources available to dependent workers and final composition. */
export type ResearchResult = z.infer<typeof ResearchResultSchema>;
