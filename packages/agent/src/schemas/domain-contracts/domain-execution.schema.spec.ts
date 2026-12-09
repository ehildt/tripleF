import { describe, expect, it } from 'vitest';

import type { DomainExecutionUnit } from './domain-execution.schema.js';
import { DomainExecutionPlanSchema, DomainExecutionUnitSchema } from './domain-execution.schema.js';

function makeUnit(id = 'research-main'): DomainExecutionUnit {
  return {
    id,
    domain: 'research',
    task: 'Research the requested topic',
    dependsOn: [],
  };
}

describe('DomainExecutionUnitSchema', () => {
  it('defaults dependencies to an empty array', () => {
    const input = {
      id: 'research-main',
      domain: 'research',
      task: 'Research the requested topic',
    };
    expect(DomainExecutionUnitSchema.parse(input)).toEqual(makeUnit());
  });

  it('accepts an optional exact-version JSON task input', () => {
    const result = DomainExecutionUnitSchema.parse({
      ...makeUnit(),
      input: {
        dataType: 'obsidian.task',
        schemaVersion: 1,
        data: { operations: ['read'] },
      },
    });

    expect(result.input).toEqual({
      dataType: 'obsidian.task',
      schemaVersion: 1,
      data: { operations: ['read'] },
    });
  });

  it('rejects non-JSON task input data', () => {
    const result = DomainExecutionUnitSchema.safeParse({
      ...makeUnit(),
      input: {
        dataType: 'obsidian.task',
        schemaVersion: 1,
        data: { invalid: undefined },
      },
    });

    expect(result.success).toBe(false);
  });

  it('rejects more than seven dependencies', () => {
    const result = DomainExecutionUnitSchema.safeParse({
      ...makeUnit(),
      dependsOn: Array.from({ length: 8 }, (_, index) => `unit-${index}`),
    });
    expect(result.success).toBe(false);
  });
});

describe('DomainExecutionPlanSchema', () => {
  it('defaults omitted plans to an empty array', () => {
    expect(DomainExecutionPlanSchema.parse(undefined)).toEqual([]);
  });

  it('accepts eight units and rejects nine', () => {
    const units = Array.from({ length: 8 }, (_, index) => makeUnit(`unit-${index}`));
    expect(DomainExecutionPlanSchema.parse(units)).toHaveLength(8);
    expect(DomainExecutionPlanSchema.safeParse([...units, makeUnit('unit-8')]).success).toBe(false);
  });

  it('rejects malformed request-local IDs', () => {
    expect(DomainExecutionUnitSchema.safeParse({ ...makeUnit(), id: 'Invalid ID' }).success).toBe(false);
  });
});
