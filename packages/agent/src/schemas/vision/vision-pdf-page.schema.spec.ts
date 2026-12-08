import { describe, expect, it } from 'vitest';

import type { VisionPdfPageResult } from './vision-pdf-page.schema.js';
import { VisionPdfPageDataDescriptor, VisionPdfPageResultSchema } from './vision-pdf-page.schema.js';

function makeResult(): VisionPdfPageResult {
  return {
    documentName: 'document.pdf',
    pageCount: 2,
    pages: [
      { pageNumber: 1, text: 'First page' },
      { pageNumber: 2, text: '' },
    ],
  };
}

describe('VisionPdfPageResultSchema', () => {
  it('retains ordered page text, including an empty page', () => {
    expect(VisionPdfPageDataDescriptor.schema.parse(makeResult())).toEqual(makeResult());
    expect(VisionPdfPageDataDescriptor.dataType).toBe('vision.pdf-page');
  });

  it('rejects missing pages and invalid page numbers', () => {
    expect(VisionPdfPageResultSchema.safeParse({ ...makeResult(), pages: [] }).success).toBe(false);
    expect(
      VisionPdfPageResultSchema.safeParse({
        ...makeResult(),
        pages: [{ pageNumber: 0, text: 'Invalid' }],
      }).success,
    ).toBe(false);
  });
});
