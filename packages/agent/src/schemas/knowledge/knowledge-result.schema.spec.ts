import { describe, expect, it } from 'vitest';

import { KnowledgeResultDataDescriptor, KnowledgeResultSchema } from './knowledge-result.schema.js';

describe('KnowledgeResultSchema', () => {
  it('accepts bounded passages and document windows', () => {
    const result = {
      passages: [
        {
          url: 'https://example.com/document',
          domain: 'example.com',
          content: 'Passage',
          chunkIndex: 0,
        },
      ],
      documents: [
        {
          url: 'https://example.com/document',
          domain: 'example.com',
          content: 'Document window',
          fromChunk: 0,
          toChunk: 1,
          hasMore: true,
        },
      ],
    };

    expect(KnowledgeResultSchema.parse(result)).toEqual(result);
    expect(KnowledgeResultDataDescriptor).toMatchObject({
      dataType: 'knowledge.result',
      schemaVersion: 1,
      schema: KnowledgeResultSchema,
    });
  });

  it('rejects binary content and invalid continuation coordinates', () => {
    expect(
      KnowledgeResultSchema.safeParse({
        passages: [
          {
            url: 'https://example.com/document',
            domain: 'example.com',
            content: Buffer.from('binary'),
          },
        ],
        documents: [],
      }).success,
    ).toBe(false);
    expect(
      KnowledgeResultSchema.safeParse({
        passages: [],
        documents: [
          {
            url: 'https://example.com/document',
            domain: 'example.com',
            content: 'Window',
            fromChunk: -1,
            toChunk: 0,
            hasMore: false,
          },
        ],
      }).success,
    ).toBe(false);
  });
});
