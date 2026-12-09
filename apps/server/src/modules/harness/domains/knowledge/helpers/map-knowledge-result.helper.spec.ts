import { describe, expect, it } from 'vitest';

import { mapKnowledgeResult } from './map-knowledge-result.helper.js';

describe('mapKnowledgeResult', () => {
  it('maps structured search and continuation envelopes', () => {
    expect(
      mapKnowledgeResult([
        {
          toolName: 'encyclopedia-search',
          result: {
            hits: [
              {
                url: 'https://example.com/doc',
                title: 'Document',
                domain: 'example.com',
                content: 'Verbatim passage',
                score: 0.8,
                chunkIndex: 2,
                chunkCount: 5,
                sourceType: 'content',
                fetchedAt: '2026-01-01T00:00:00.000Z',
              },
            ],
          },
        },
        {
          toolName: 'encyclopedia-read',
          result: {
            document: {
              url: 'https://example.com/doc',
              title: 'Document',
              domain: 'example.com',
              content: 'Next window',
              totalChunks: 5,
              fromChunk: 3,
              toChunk: 4,
              hasMore: false,
            },
          },
        },
      ]),
    ).toEqual({
      passages: [
        {
          url: 'https://example.com/doc',
          title: 'Document',
          domain: 'example.com',
          content: 'Verbatim passage',
          score: 0.8,
          chunkIndex: 2,
          chunkCount: 5,
        },
      ],
      documents: [
        {
          url: 'https://example.com/doc',
          title: 'Document',
          domain: 'example.com',
          content: 'Next window',
          fromChunk: 3,
          toChunk: 4,
          hasMore: false,
        },
      ],
    });
  });

  it('accepts an empty document result and rejects prose-only envelopes', () => {
    expect(
      mapKnowledgeResult([
        { toolName: 'encyclopedia-read', result: { document: null } },
      ]),
    ).toEqual({ passages: [], documents: [] });
    expect(() =>
      mapKnowledgeResult([
        { toolName: 'encyclopedia-search', result: { text: 'prose' } },
      ]),
    ).toThrow('Knowledge search returned an invalid structured result');
    expect(() =>
      mapKnowledgeResult([
        { toolName: 'encyclopedia-read', result: { text: 'prose' } },
      ]),
    ).toThrow('Knowledge read returned an invalid structured result');
  });
});
