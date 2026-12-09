import type { VisionTask } from '@triplef/agent/schemas';

import { findMatchingVisionTask } from './find-matching-vision-task.helper.js';

function createImageTask(hashes: string[]): VisionTask {
  return {
    operation: 'describe',
    task: 'Describe',
    preprocessing: { resize: true, variants: [] },
    images: hashes.map((hash) => ({
      hash,
      url: `/storage/${hash}`,
      name: hash,
      mimeType: 'image/png',
    })),
  };
}

function createPdfTask(hash = 'page-1'): VisionTask {
  return {
    operation: 'pdf-page',
    task: 'Transcribe',
    preprocessing: { resize: false, variants: [] },
    documentName: 'doc.pdf',
    pageCount: 1,
    pages: [
      {
        pageNumber: 1,
        hash,
        name: 'doc.pdf · page 1',
        url: `/storage/${hash}`,
        mimeType: 'image/jpeg',
      },
    ],
  };
}

describe('findMatchingVisionTask', () => {
  it('matches exact image identity and skips already routed tasks', () => {
    const first = createImageTask(['a']);
    const second = createImageTask(['b']);

    expect(findMatchingVisionTask([first, second], first, new Set())).toBe(0);
    expect(findMatchingVisionTask([first, second], first, new Set([0]))).toBe(
      -1,
    );
  });

  it('matches PDF document and page identity', () => {
    const task = createPdfTask();

    expect(findMatchingVisionTask([task], task, new Set())).toBe(0);
    expect(
      findMatchingVisionTask([task], createPdfTask('foreign'), new Set()),
    ).toBe(-1);
  });

  it('does not match different operations with the same payload', () => {
    const task = createImageTask(['same']);
    const compare = { ...task, operation: 'compare' } as VisionTask;

    expect(findMatchingVisionTask([compare], task, new Set())).toBe(-1);
  });
});
