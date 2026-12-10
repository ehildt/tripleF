import { describe, expect, it } from 'vitest';

import { IntentSchema } from './intent.schema.js';

describe('IntentSchema execution plan compatibility', () => {
  it('defaults omitted classifier output to an empty execution plan without tool selections', () => {
    const intent = IntentSchema.parse({
      template: 'text',
      reasoning: 'Ordinary conversation requires no domain units.',
    });
    expect(intent.executionPlan).toEqual([]);
    expect(intent).not.toHaveProperty('tools');
  });

  it('retains validated classifier execution units without repurposing plan', () => {
    const intent = IntentSchema.parse({
      template: 'describe',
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
