import { describe, expect, it } from 'vitest';

import { ObsidianResultDataDescriptor, ObsidianResultSchema } from './obsidian-result.schema.js';

describe('ObsidianResultSchema', () => {
  it('accepts serializable curation and clarification outcomes', () => {
    const result = {
      status: 'completed',
      notes: [{ path: 'Vault/Note.md', operation: 'update' }],
      workingNotePath: 'Vault/Note.md',
    };

    expect(ObsidianResultSchema.parse(result)).toEqual(result);
    expect(ObsidianResultDataDescriptor).toMatchObject({
      dataType: 'obsidian.result',
      schemaVersion: 1,
      schema: ObsidianResultSchema,
    });
    expect(
      ObsidianResultSchema.parse({
        status: 'clarification',
        notes: [],
        clarification: 'Which note should I update?',
      }),
    ).toMatchObject({ status: 'clarification' });
  });

  it('rejects unknown note operations and embedded note bodies', () => {
    expect(
      ObsidianResultSchema.safeParse({
        status: 'completed',
        notes: [{ path: 'Vault/Note.md', operation: 'overwrite' }],
      }).success,
    ).toBe(false);
    expect(
      ObsidianResultSchema.safeParse({
        status: 'completed',
        notes: [],
        content: Buffer.from('note'),
      }).success,
    ).toBe(false);
  });
});
