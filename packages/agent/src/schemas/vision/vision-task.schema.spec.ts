import { describe, expect, it } from 'vitest';

import type { VisionImageReference, VisionPdfPageReference } from './vision-media.schema.js';
import type { VisionTask } from './vision-task.schema.js';
import { VisionTaskDataDescriptor, VisionTaskSchema } from './vision-task.schema.js';

function makeImage(name = 'image.png'): VisionImageReference {
  return {
    url: '/api/v1/object-storage/image-hash',
    name,
    hash: 'image-hash',
    mimeType: 'image/png',
  };
}

function makeDescribeTask(): VisionTask {
  return {
    operation: 'describe',
    task: 'Describe the attached image',
    images: [makeImage()],
    preprocessing: { resize: true, variants: [] },
  };
}

function makePdfPage(pageNumber = 1): VisionPdfPageReference {
  return { ...makeImage(`page-${pageNumber}.png`), pageNumber };
}

describe('VisionTaskSchema', () => {
  it('applies the default server-resolved preprocessing requirements', () => {
    const input = {
      operation: 'describe',
      task: 'Describe the attached image',
      images: [makeImage()],
    };
    expect(VisionTaskSchema.parse(input)).toEqual(makeDescribeTask());
    expect(VisionTaskDataDescriptor.dataType).toBe('vision.task');
  });

  it('requires at least two images for comparison', () => {
    expect(
      VisionTaskSchema.safeParse({
        ...makeDescribeTask(),
        operation: 'compare',
        images: [makeImage()],
      }).success,
    ).toBe(false);
    expect(
      VisionTaskSchema.safeParse({
        ...makeDescribeTask(),
        operation: 'compare',
        images: [makeImage('one.png'), makeImage('two.png')],
      }).success,
    ).toBe(true);
  });

  it('accepts page-numbered PDF references and requested variants', () => {
    const result = VisionTaskSchema.parse({
      operation: 'pdf-page',
      task: 'Transcribe the selected pages',
      documentName: 'document.pdf',
      pageCount: 2,
      pages: [makePdfPage(1), makePdfPage(2)],
      preprocessing: { variants: ['grayscale'] },
    });
    expect(result.operation).toBe('pdf-page');
    expect(result.preprocessing).toEqual({
      resize: true,
      variants: ['grayscale'],
    });
  });

  it('rejects unknown operations and embedded raw buffers', () => {
    expect(
      VisionTaskSchema.safeParse({
        ...makeDescribeTask(),
        operation: 'transform',
      }).success,
    ).toBe(false);
    expect(
      VisionTaskSchema.safeParse({
        ...makeDescribeTask(),
        buffer: Buffer.from('raw'),
      }).success,
    ).toBe(false);
  });
});
