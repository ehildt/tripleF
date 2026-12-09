import type {
  CompareResult,
  DescribeResult,
  OcrResult,
} from '@triplef/agent/schemas';

import { createVisionImageResult } from './create-vision-image-result.helper.js';

const responseBase = {
  content: '{}',
  data: {},
  usage: {},
};
const processedMedia = [
  {
    sourceRef: '/storage/source',
    url: '/storage/processed',
    name: 'image.png',
    hash: 'processed-hash',
    mimeType: 'image/png',
    variant: 'original',
  },
];
const usage = { inputTokens: 5, outputTokens: 3 };

describe('createVisionImageResult', () => {
  it('creates a typed describe result', () => {
    const result: DescribeResult = {
      category: 'Description',
      title: 'Title',
      subtitle: '',
      sectionContent: '',
    };

    expect(
      createVisionImageResult({
        response: { ...responseBase, operation: 'describe', result },
        processedMedia,
        usage,
      }),
    ).toEqual({
      operation: 'describe',
      outputType: 'vision.describe',
      schemaVersion: 1,
      result,
      processedMedia,
      usage,
    });
  });

  it('creates a typed compare result', () => {
    const result: CompareResult = {
      category: 'Comparison',
      title: 'Title',
      subtitle: '',
      sectionContent: '',
    };

    expect(
      createVisionImageResult({
        response: { ...responseBase, operation: 'compare', result },
        processedMedia,
        usage,
      }),
    ).toEqual({
      operation: 'compare',
      outputType: 'vision.compare',
      schemaVersion: 1,
      result,
      processedMedia,
      usage,
    });
  });

  it('creates a typed OCR result', () => {
    const result: OcrResult = {
      category: 'OCR',
      title: 'Title',
      subtitle: '',
      sectionContent: '',
    };

    expect(
      createVisionImageResult({
        response: { ...responseBase, operation: 'ocr', result },
        processedMedia,
        usage,
      }),
    ).toEqual({
      operation: 'ocr',
      outputType: 'vision.ocr',
      schemaVersion: 1,
      result,
      processedMedia,
      usage,
    });
  });
});
