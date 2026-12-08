import { describe, expect, it } from 'vitest';

import { VisionCompareDataDescriptor } from '../response/compare-json.schema.js';
import type { DescribeResult } from '../response/describe-json.schema.js';
import { VisionDescribeDataDescriptor } from '../response/describe-json.schema.js';
import { VisionOcrDataDescriptor } from '../response/ocr-json.schema.js';

import type { VisionProcessedMedia } from './vision-media.schema.js';
import { VisionPdfPageDataDescriptor } from './vision-pdf-page.schema.js';
import type { VisionResult } from './vision-result.schema.js';
import { VisionResultDataDescriptor, VisionResultSchema } from './vision-result.schema.js';

function makeDescribeData(): DescribeResult {
  return {
    category: 'Image',
    title: 'Attached image',
    subtitle: 'Visual analysis',
    sectionContent: 'The image contains a diagram.',
  };
}

function makeProcessedMedia(): VisionProcessedMedia {
  return {
    sourceRef: 'image-hash',
    url: '/api/v1/object-storage/processed-hash',
    name: 'image-grayscale.png',
    hash: 'processed-hash',
    mimeType: 'image/png',
    variant: 'grayscale',
    width: 1024,
    height: 768,
  };
}

function makeDescribeResult(): Extract<VisionResult, { operation: 'describe' }> {
  return {
    operation: 'describe',
    outputType: VisionDescribeDataDescriptor.dataType,
    schemaVersion: VisionDescribeDataDescriptor.schemaVersion,
    result: makeDescribeData(),
    processedMedia: [makeProcessedMedia()],
    usage: { inputTokens: 100, outputTokens: 20 },
  };
}

describe('VisionResultSchema', () => {
  it('validates describe output through the shared descriptor', () => {
    expect(VisionResultDataDescriptor.schema.parse(makeDescribeResult())).toEqual(makeDescribeResult());
    expect(VisionDescribeDataDescriptor.schema.parse(makeDescribeData())).toEqual(makeDescribeData());
    expect(VisionResultDataDescriptor.schemaVersion).toBe(1);
  });

  it('accepts compare, OCR, and serializable PDF-page variants', () => {
    const results: VisionResult[] = [
      {
        ...makeDescribeResult(),
        operation: 'compare',
        outputType: VisionCompareDataDescriptor.dataType,
        schemaVersion: VisionCompareDataDescriptor.schemaVersion,
      },
      {
        ...makeDescribeResult(),
        operation: 'ocr',
        outputType: VisionOcrDataDescriptor.dataType,
        schemaVersion: VisionOcrDataDescriptor.schemaVersion,
      },
      {
        operation: 'pdf-page',
        outputType: VisionPdfPageDataDescriptor.dataType,
        schemaVersion: VisionPdfPageDataDescriptor.schemaVersion,
        result: {
          documentName: 'document.pdf',
          pageCount: 1,
          pages: [{ pageNumber: 1, text: 'Page text' }],
        },
        processedMedia: [{ ...makeProcessedMedia(), pageNumber: 1 }],
        usage: {},
      },
    ];
    for (const result of results) {
      expect(VisionResultSchema.safeParse(result).success).toBe(true);
      expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    }
  });

  it('rejects mismatched operation/output types and invalid typed results', () => {
    expect(
      VisionResultSchema.safeParse({
        ...makeDescribeResult(),
        outputType: VisionCompareDataDescriptor.dataType,
      }).success,
    ).toBe(false);
    expect(
      VisionResultSchema.safeParse({
        ...makeDescribeResult(),
        result: { ...makeDescribeData(), title: '' },
      }).success,
    ).toBe(false);
  });
});
