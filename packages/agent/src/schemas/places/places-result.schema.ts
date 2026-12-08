import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

const PlaceResultSchema = z.strictObject({
  name: z.string().trim().min(1).max(512),
  address: z.string().trim().min(1).max(1024),
  phoneNumber: z.string().max(128).optional(),
  rating: z.number().min(0).optional(),
  ratingCount: z.number().int().nonnegative().optional(),
  category: z.string().max(256).optional(),
  website: z.url().max(2048).optional(),
});

const PlaceReviewSchema = z.strictObject({
  author: z.string().trim().min(1).max(256),
  text: z.string().trim().min(1).max(8000),
  rating: z.number().min(0).optional(),
  publishedAt: z.string().max(128).optional(),
  place: z.string().max(512).optional(),
});

/** Bounded places and business reviews produced by local-search work. */
export const PlacesResultSchema = z.strictObject({
  places: z.array(PlaceResultSchema).max(64),
  reviews: z.array(PlaceReviewSchema).max(64),
});

/** Exact-version descriptor for places and review handoffs. */
export const PlacesResultDataDescriptor = {
  dataType: 'places.result',
  schemaVersion: 1,
  schema: PlacesResultSchema,
} as const satisfies DomainDataDescriptor<typeof PlacesResultSchema>;

/** Validated provider-neutral place and review output. */
export type PlacesResult = z.infer<typeof PlacesResultSchema>;
