import { describe, expect, it } from 'vitest';

import { normalizeVisionUnitInputs } from './normalize-vision-unit-inputs.helper.js';

describe('normalizeVisionUnitInputs', () => {
  it('normalizes null and empty Vision placeholders without touching real input', () => {
    const realInput = {
      dataType: 'vision.task',
      schemaVersion: 1,
      data: { operation: 'describe' },
    };
    const parsed = {
      executionPlan: [
        { domain: 'vision', input: {} },
        { domain: 'vision', input: null },
        { domain: 'vision', input: realInput },
        { domain: 'obsidian', input: {} },
      ],
    };

    normalizeVisionUnitInputs(parsed);

    expect(parsed.executionPlan[0]).not.toHaveProperty('input');
    expect(parsed.executionPlan[1]).not.toHaveProperty('input');
    expect(parsed.executionPlan[2].input).toBe(realInput);
    expect(parsed.executionPlan[3].input).toEqual({});
  });

  it('ignores malformed plan containers for the schema validator to report', () => {
    const parsed = { executionPlan: {} };
    expect(() => normalizeVisionUnitInputs(parsed)).not.toThrow();
  });
});
