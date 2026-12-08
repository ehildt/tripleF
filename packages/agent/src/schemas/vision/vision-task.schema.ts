import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';
import { VARIANT_NAMES } from '../helpers/tools/tool-registry.constant.js';

import { VisionImageReferenceSchema, VisionPdfPageReferenceSchema } from './vision-media.schema.js';

const VisionPreprocessingSchema = z.strictObject({
  /** Whether the server should apply its configured resize policy. */
  resize: z.boolean().default(true),
  /** Server-approved variants selected for this operation. */
  variants: z.array(z.enum(VARIANT_NAMES)).max(VARIANT_NAMES.length).default([]),
});

const VisionTaskBaseSchema = z.object({
  /** Self-contained visual task with only the context this unit requires. */
  task: z.string().trim().min(1).max(4000),
  /** Server-resolved preprocessing requirements; raw Sharp options stay internal. */
  preprocessing: VisionPreprocessingSchema.prefault({}),
});

const DescribeVisionTaskSchema = z.strictObject({
  ...VisionTaskBaseSchema.shape,
  /** Describe one or more attached images. */
  operation: z.literal('describe'),
  /** Image references to describe. */
  images: z.array(VisionImageReferenceSchema).min(1).max(16),
});

const CompareVisionTaskSchema = z.strictObject({
  ...VisionTaskBaseSchema.shape,
  /** Compare attached images rather than comparing textual concepts. */
  operation: z.literal('compare'),
  /** At least two image references are required for comparison. */
  images: z.array(VisionImageReferenceSchema).min(2).max(16),
});

const OcrVisionTaskSchema = z.strictObject({
  ...VisionTaskBaseSchema.shape,
  /** Extract readable text from attached images. */
  operation: z.literal('ocr'),
  /** Image references to transcribe. */
  images: z.array(VisionImageReferenceSchema).min(1).max(16),
});

const PdfPageVisionTaskSchema = z.strictObject({
  ...VisionTaskBaseSchema.shape,
  /** Transcribe selected PDF pages sequentially. */
  operation: z.literal('pdf-page'),
  /** Original document filename used in page prompts. */
  documentName: z.string().trim().min(1).max(512),
  /** Total source document page count. */
  pageCount: z.int().min(1),
  /** Stored page images with explicit one-based source page numbers. */
  pages: z.array(VisionPdfPageReferenceSchema).min(1).max(100),
});

/** Discriminated serializable input accepted by the future VisionAssistant. */
export const VisionTaskSchema = z.discriminatedUnion('operation', [
  DescribeVisionTaskSchema,
  CompareVisionTaskSchema,
  OcrVisionTaskSchema,
  PdfPageVisionTaskSchema,
]);

/** Versioned descriptor for discriminated VisionAssistant task input. */
export const VisionTaskDataDescriptor = {
  dataType: 'vision.task',
  schemaVersion: 1,
  schema: VisionTaskSchema,
} as const satisfies DomainDataDescriptor<typeof VisionTaskSchema>;

/** Validated describe/compare/OCR/PDF-page task with serializable references. */
export type VisionTask = z.infer<typeof VisionTaskSchema>;
