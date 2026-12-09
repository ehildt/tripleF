import { describe, expect, it } from 'vitest';

import { ObsidianTaskDataDescriptor, ObsidianTaskSchema } from './obsidian-task.schema.js';

describe('ObsidianTaskSchema', () => {
  it('accepts unique explicit operation categories', () => {
    expect(ObsidianTaskSchema.parse({ operations: ['read', 'update', 'open'] })).toEqual({
      operations: ['read', 'update', 'open'],
    });
  });

  it('requires at least one operation and rejects duplicates', () => {
    expect(ObsidianTaskSchema.safeParse({ operations: [] }).success).toBe(false);
    expect(ObsidianTaskSchema.safeParse({ operations: ['read', 'read'] }).success).toBe(false);
  });

  it('owns the exact-version obsidian.task descriptor', () => {
    expect(ObsidianTaskDataDescriptor).toMatchObject({
      dataType: 'obsidian.task',
      schemaVersion: 1,
      schema: ObsidianTaskSchema,
    });
  });
});
