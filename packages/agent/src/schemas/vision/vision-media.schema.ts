import { z } from 'zod';

const MediaNameSchema = z.string().trim().min(1).max(512);
const MediaReferenceSchema = z.string().trim().min(1).max(2048);
const MediaHashSchema = z.string().trim().min(1).max(256);
const MediaTypeSchema = z.string().trim().min(1).max(128);
const PageNumberSchema = z.int().min(1);

/** Serializable attachment/storage reference consumed by vision work. */
export const VisionImageReferenceSchema = z.strictObject({
  /** Absolute or application-relative object-storage URL. */
  url: MediaReferenceSchema,
  /** Original attachment filename. */
  name: MediaNameSchema,
  /** Stable stored-content identity. */
  hash: MediaHashSchema,
  /** Attachment MIME type. */
  mimeType: MediaTypeSchema,
});

/** Page-numbered PDF image reference consumed by sequential transcription. */
export const VisionPdfPageReferenceSchema = VisionImageReferenceSchema.extend({
  /** One-based page number within the source document. */
  pageNumber: PageNumberSchema,
});

/** Serializable processed image reference emitted by vision work. */
export const VisionProcessedMediaSchema = z.strictObject({
  /** Input attachment identity from which this media was derived. */
  sourceRef: MediaReferenceSchema,
  /** Absolute or application-relative stored-media URL. */
  url: MediaReferenceSchema,
  /** Stored filename. */
  name: MediaNameSchema,
  /** Stored-content identity. */
  hash: MediaHashSchema,
  /** Stored-media MIME type. */
  mimeType: MediaTypeSchema,
  /** Applied variant name, including application-owned original/default labels. */
  variant: z.string().trim().min(1).max(64),
  /** Stored width in pixels when known. */
  width: z.int().min(1).optional(),
  /** Stored height in pixels when known. */
  height: z.int().min(1).optional(),
  /** Source PDF page when this media represents a document page. */
  pageNumber: PageNumberSchema.optional(),
});

/** Validated serializable image attachment/storage reference. */
export type VisionImageReference = z.infer<typeof VisionImageReferenceSchema>;
/** Validated PDF image reference with its one-based source page number. */
export type VisionPdfPageReference = z.infer<typeof VisionPdfPageReferenceSchema>;
/** Validated stored-media reference and variant metadata produced by vision work. */
export type VisionProcessedMedia = z.infer<typeof VisionProcessedMediaSchema>;
