import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';
import { DomainUsageSchema } from '../domain-contracts/domain-usage.schema.js';
import { compareSchema, VisionCompareDataDescriptor } from '../response/compare-json.schema.js';
import { describeSchema, VisionDescribeDataDescriptor } from '../response/describe-json.schema.js';
import { ocrSchema, VisionOcrDataDescriptor } from '../response/ocr-json.schema.js';

import { VisionProcessedMediaSchema } from './vision-media.schema.js';
import { VisionPdfPageDataDescriptor, VisionPdfPageResultSchema } from './vision-pdf-page.schema.js';

const VisionResultBaseSchema = z.object({
  /** Stored processed-media references; raw image bytes are never included. */
  processedMedia: z.array(VisionProcessedMediaSchema).max(100),
  /** Provider-neutral model-token accounting for this vision operation. */
  usage: DomainUsageSchema,
});

const VisionDescribeResultSchema = z.strictObject({
  ...VisionResultBaseSchema.shape,
  /** Selects image description output. */
  operation: z.literal('describe'),
  /** Stable output type shared with domain output events. */
  outputType: z.literal(VisionDescribeDataDescriptor.dataType),
  /** Exact describe schema version. */
  schemaVersion: z.literal(VisionDescribeDataDescriptor.schemaVersion),
  /** Existing validated description response shape. */
  result: describeSchema,
});

const VisionCompareResultSchema = z.strictObject({
  ...VisionResultBaseSchema.shape,
  /** Selects image comparison output. */
  operation: z.literal('compare'),
  /** Stable output type shared with domain output events. */
  outputType: z.literal(VisionCompareDataDescriptor.dataType),
  /** Exact comparison schema version. */
  schemaVersion: z.literal(VisionCompareDataDescriptor.schemaVersion),
  /** Existing validated comparison response shape. */
  result: compareSchema,
});

const VisionOcrResultSchema = z.strictObject({
  ...VisionResultBaseSchema.shape,
  /** Selects image OCR output. */
  operation: z.literal('ocr'),
  /** Stable output type shared with domain output events. */
  outputType: z.literal(VisionOcrDataDescriptor.dataType),
  /** Exact OCR schema version. */
  schemaVersion: z.literal(VisionOcrDataDescriptor.schemaVersion),
  /** Existing validated OCR response shape. */
  result: ocrSchema,
});

const VisionPdfResultSchema = z.strictObject({
  ...VisionResultBaseSchema.shape,
  /** Selects sequential PDF-page transcription output. */
  operation: z.literal('pdf-page'),
  /** Stable output type shared with domain output events. */
  outputType: z.literal(VisionPdfPageDataDescriptor.dataType),
  /** Exact PDF-page schema version. */
  schemaVersion: z.literal(VisionPdfPageDataDescriptor.schemaVersion),
  /** Serializable ordered page transcriptions. */
  result: VisionPdfPageResultSchema,
});

/** Typed vision output accepted by explicit downstream consumers. */
export const VisionResultSchema = z.discriminatedUnion('operation', [
  VisionDescribeResultSchema,
  VisionCompareResultSchema,
  VisionOcrResultSchema,
  VisionPdfResultSchema,
]);

/** Versioned descriptor for the discriminated vision-result union. */
export const VisionResultDataDescriptor = {
  dataType: 'vision.result',
  schemaVersion: 1,
  schema: VisionResultSchema,
} as const satisfies DomainDataDescriptor<typeof VisionResultSchema>;

/** Validated, versioned describe/compare/OCR/PDF-page vision output. */
export type VisionResult = z.infer<typeof VisionResultSchema>;
