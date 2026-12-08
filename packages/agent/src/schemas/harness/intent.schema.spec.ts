import { describe, expect, it } from 'vitest';

import { IntentSchema } from './intent.schema.js';

describe('IntentSchema execution plan compatibility', () => {
  it('defaults legacy classifier output to an empty execution plan', () => {
    const intent = IntentSchema.parse({
      template: 'text',
      tools: [],
      reasoning: 'Ordinary conversation requires no domain units.',
    });
    expect(intent.executionPlan).toEqual([]);
  });

  it('retains validated classifier execution units without repurposing plan', () => {
    const intent = IntentSchema.parse({
      template: 'describe',
      tools: [],
      reasoning: 'The attached image requires visual analysis.',
      executionPlan: [
        {
          id: 'vision-main',
          domain: 'vision',
          task: 'Describe the attached image',
        },
      ],
      plan: { images: { variants: ['grayscale'] } },
    });
    expect(intent.executionPlan).toHaveLength(1);
    expect(intent.executionPlan[0].dependsOn).toEqual([]);
    expect(intent.plan.images?.variants).toEqual(['grayscale']);
    expect(intent.plan.images?.resize).toBe(true);
  });
});
