import { describe, expect, it } from 'vitest';

import { MemoryResultDataDescriptor, MemoryResultSchema } from './memory-result.schema.js';

describe('MemoryResultSchema', () => {
  it('accepts bounded recalled facts and explicit mutations', () => {
    const result = {
      facts: [
        {
          id: 'fact-1',
          text: 'Remembered fact',
          score: 0.8,
          path: 'likes.example',
        },
      ],
      mutations: [{ operation: 'partition-delete', recordId: 'fact-2', status: 'completed' }],
    };

    expect(MemoryResultSchema.parse(result)).toEqual(result);
    expect(MemoryResultDataDescriptor).toMatchObject({
      dataType: 'memory.result',
      schemaVersion: 1,
      schema: MemoryResultSchema,
    });
  });

  it('rejects runtime scope objects and unknown mutations', () => {
    expect(
      MemoryResultSchema.safeParse({
        facts: [],
        mutations: [{ operation: 'remember', status: 'completed' }],
      }).success,
    ).toBe(false);
    expect(
      MemoryResultSchema.safeParse({
        facts: [],
        mutations: [],
        memoryScope: { partition: 'secret-scope' },
      }).success,
    ).toBe(false);
  });
});
