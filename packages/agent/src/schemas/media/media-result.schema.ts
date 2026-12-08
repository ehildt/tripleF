import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

const MediaImageCandidateSchema = z.strictObject({
  imageUrl: z.url().max(2048),
  title: z.string().max(512).optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  source: z.string().max(2048).optional(),
});

const MediaVideoCandidateSchema = z.strictObject({
  videoUrl: z.url().max(2048),
  title: z.string().max(512).optional(),
  duration: z.string().max(64).optional(),
  channel: z.string().max(512).optional(),
  publishedAt: z.string().max(128).optional(),
  views: z.number().int().nonnegative().optional(),
  thumbnailUrl: z.url().max(2048).optional(),
  description: z.string().max(8000).optional(),
});

/** Bounded image and video candidates discovered by the media worker. */
export const MediaResultSchema = z.strictObject({
  images: z.array(MediaImageCandidateSchema).max(64),
  videos: z.array(MediaVideoCandidateSchema).max(64),
});

/** Exact-version descriptor for media discovery handoffs. */
export const MediaResultDataDescriptor = {
  dataType: 'media.result',
  schemaVersion: 1,
  schema: MediaResultSchema,
} as const satisfies DomainDataDescriptor<typeof MediaResultSchema>;

/** Validated media candidates without embedded binary content. */
export type MediaResult = z.infer<typeof MediaResultSchema>;
