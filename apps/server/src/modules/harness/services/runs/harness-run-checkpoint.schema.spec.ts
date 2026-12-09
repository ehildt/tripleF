import { describe, expect, it } from 'vitest';

import { HarnessInterpretationCheckpointSchema } from './harness-run-checkpoint.schema.js';

const INPUT_HASH = 'a'.repeat(64);

describe('HarnessInterpretationCheckpointSchema', () => {
  it('parses the input binding, final intent, and optional token usage', () => {
    const checkpoint = HarnessInterpretationCheckpointSchema.parse({
      inputHash: INPUT_HASH,
      intent: { template: 'text', tools: [], reasoning: '' },
      inputTokens: 10,
      outputTokens: 5,
    });

    expect(checkpoint).toMatchObject({
      inputHash: INPUT_HASH,
      intent: {
        template: 'text',
        executionPlan: [],
        needsClarification: false,
      },
      inputTokens: 10,
      outputTokens: 5,
    });
  });

  it('rejects invalid intent, input binding, and negative usage', () => {
    expect(() =>
      HarnessInterpretationCheckpointSchema.parse({ intent: {} }),
    ).toThrow();
    expect(() =>
      HarnessInterpretationCheckpointSchema.parse({
        inputHash: 'invalid',
        intent: { template: 'text', tools: [], reasoning: '' },
      }),
    ).toThrow();
    expect(() =>
      HarnessInterpretationCheckpointSchema.parse({
        inputHash: INPUT_HASH,
        intent: { template: 'text', tools: [], reasoning: '' },
        inputTokens: -1,
      }),
    ).toThrow();
  });
});
