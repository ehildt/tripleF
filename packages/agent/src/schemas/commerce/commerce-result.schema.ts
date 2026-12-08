import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

const CommerceOfferSchema = z.strictObject({
  title: z.string().trim().min(1).max(512),
  price: z.string().trim().min(1).max(128),
  seller: z.string().trim().min(1).max(256),
  url: z.url().max(2048),
  delivery: z.string().max(512).optional(),
  rating: z.number().min(0).optional(),
  ratingCount: z.number().int().nonnegative().optional(),
  imageUrl: z.url().max(2048).optional(),
});

/** Compact commerce output containing bounded product offers. */
export const CommerceResultSchema = z.strictObject({
  offers: z.array(CommerceOfferSchema).max(64),
});

/** Exact-version descriptor for commerce handoffs. */
export const CommerceResultDataDescriptor = {
  dataType: 'commerce.result',
  schemaVersion: 1,
  schema: CommerceResultSchema,
} as const satisfies DomainDataDescriptor<typeof CommerceResultSchema>;

/** Validated shopping offers with provider-neutral seller and URL fields. */
export type CommerceResult = z.infer<typeof CommerceResultSchema>;
