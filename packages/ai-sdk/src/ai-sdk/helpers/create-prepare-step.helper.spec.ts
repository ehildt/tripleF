import { describe, expect, it, vi } from 'vitest';

import { createPrepareStep } from './create-prepare-step.helper.js';

vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  pruneMessages: vi.fn(({ messages }: { messages: unknown[] }) => ['pruned', ...messages]),
}));

describe('createPrepareStep', () => {
  it('keeps the initial required tool call unchanged', () => {
    const prepareStep = createPrepareStep();

    expect(prepareStep({ steps: [] } as never)).toEqual({});
  });

  it('relaxes follow-up tool choice and prunes reasoning', () => {
    const prepareStep = createPrepareStep();

    expect(prepareStep({ steps: [{}], messages: ['message'] } as never)).toEqual({
      toolChoice: 'auto',
      messages: ['pruned', 'message'],
    });
  });

  it('preserves an explicit tool choice on follow-up steps', () => {
    const prepareStep = createPrepareStep('required');

    expect(prepareStep({ steps: [{}], messages: ['message'] } as never)).toEqual({ messages: ['pruned', 'message'] });
  });
});
