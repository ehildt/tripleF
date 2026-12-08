import { describe, expect, it } from 'vitest';

import { buildFinanceWorkerPrompt } from './finance-worker.prompt.js';

describe('buildFinanceWorkerPrompt', () => {
  it('contains finance chart-source policy and explicit temporal grounding', () => {
    const prompt = buildFinanceWorkerPrompt({
      task: 'Research the instrument',
      toolNames: ['eodhdSearch', 'eodhdHistory'],
      language: 'en',
      currentTimestamp: '2026-12-08T12:00:00Z',
    });

    expect(prompt).toContain('You are FinanceAssistant');
    expect(prompt).toContain('eodhdHistory');
    expect(prompt).toContain('STOCK MARKET');
    expect(prompt).toContain('2026-12-08T12:00:00Z');
    expect(prompt).not.toContain('*ImageSearch');
  });
});
