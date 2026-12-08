import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

/** Serializable replacement for the PDF describer's request-local Map output. */
export const VisionPdfPageResultSchema = z.strictObject({
  /** Original PDF filename. */
  documentName: z.string().trim().min(1).max(512),
  /** Total page count supplied to the vision model as document context. */
  pageCount: z.int().min(1),
  /** Page transcriptions in source order, without image bytes. */
  pages: z
    .array(
      z.strictObject({
        /** One-based source page number. */
        pageNumber: z.int().min(1),
        /** Extracted page text; empty when the model found no readable content. */
        text: z.string().max(128_000),
      }),
    )
    .min(1)
    .max(100),
});

/** Versioned descriptor for serializable PDF-page transcription results. */
export const VisionPdfPageDataDescriptor = {
  dataType: 'vision.pdf-page',
  schemaVersion: 1,
  schema: VisionPdfPageResultSchema,
} as const satisfies DomainDataDescriptor<typeof VisionPdfPageResultSchema>;

/** Validated PDF identity and ordered page-number/text results. */
export type VisionPdfPageResult = z.infer<typeof VisionPdfPageResultSchema>;
