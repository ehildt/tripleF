import { describe, expect, it } from 'vitest';

import { extractReferences } from './extract-references.helper.js';

describe('extractReferences', () => {
  it('retains fetched content and excludes search-list results', () => {
    const fetched = { url: 'https://example.com', content: 'Full article' };

    expect(
      extractReferences([
        {
          toolName: 'serperWebSearch',
          result: { results: [{ link: 'https://example.com' }] },
        },
        { toolName: 'webFetch', result: fetched },
      ]),
    ).toEqual([fetched]);
  });

  it('projects structured Memory and Knowledge envelopes into source records', () => {
    const references = extractReferences([
      {
        toolName: 'memory-partition-recall',
        result: {
          hits: [
            {
              id: 'memory-1',
              role: 'user',
              text: 'Remembered preference',
              tags: [],
              path: 'preferences.language',
              createdAt: '2026-01-01T00:00:00.000Z',
              score: 0.9,
            },
          ],
        },
      },
      {
        toolName: 'encyclopedia-search',
        result: {
          hits: [
            {
              url: 'https://example.com/doc',
              domain: 'example.com',
              content: 'Verbatim passage',
              score: 0.8,
              chunkIndex: 0,
              chunkCount: 2,
              sourceType: 'content',
              fetchedAt: '2026-01-01T00:00:00.000Z',
            },
          ],
        },
      },
    ]);

    expect(references).toEqual([
      expect.objectContaining({
        id: 'memory-1',
        text: 'Remembered preference',
      }),
      expect.objectContaining({
        url: 'https://example.com/doc',
        content: 'Verbatim passage',
      }),
    ]);
  });
});
