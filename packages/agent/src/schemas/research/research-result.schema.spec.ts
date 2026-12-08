import { describe, expect, it } from 'vitest';

import { ResearchResultDataDescriptor, ResearchResultSchema } from './research-result.schema.js';

describe('ResearchResultSchema', () => {
  it('accepts bounded serializable research sources', () => {
    const result = {
      sources: [
        {
          url: 'https://example.com/research',
          title: 'Research',
          content: 'Fetched content',
        },
      ],
    };

    expect(ResearchResultSchema.parse(result)).toEqual(result);
    expect(ResearchResultDataDescriptor).toMatchObject({
      dataType: 'research.result',
      schemaVersion: 1,
      schema: ResearchResultSchema,
    });
  });

  it('rejects non-serializable source content and excess sources', () => {
    expect(
      ResearchResultSchema.safeParse({
        sources: [{ content: Buffer.from('binary') }],
      }).success,
    ).toBe(false);
    expect(ResearchResultSchema.safeParse({ sources: Array(65).fill({}) }).success).toBe(false);
  });
});
