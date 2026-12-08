import { describe, expect, it } from 'vitest';

import { buildCommerceWorkerPrompt } from './commerce-worker.prompt.js';

describe('buildCommerceWorkerPrompt', () => {
  it('contains product and shopping guidance without business-review rules', () => {
    const prompt = buildCommerceWorkerPrompt({
      task: 'Find offers for the exact product',
      toolNames: ['serperShoppingSearch'],
      language: 'en',
      currentTimestamp: '2026-12-08T12:00:00Z',
    });

    expect(prompt).toContain('You are CommerceAssistant');
    expect(prompt).toContain('QUERY CRAFTING (product task)');
    expect(prompt).toContain('*ShoppingSearch');
    expect(prompt).toContain('2026-12-08T12:00:00Z');
    expect(prompt).not.toContain('*ReviewsSearch');
  });
});
