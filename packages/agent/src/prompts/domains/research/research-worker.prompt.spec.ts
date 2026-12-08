import { describe, expect, it } from 'vitest';

import { buildResearchWorkerPrompt } from './research-worker.prompt.js';

describe('buildResearchWorkerPrompt', () => {
  it('contains research guidance and no media or places query policy', () => {
    const prompt = buildResearchWorkerPrompt({
      task: 'Research the latest release',
      toolNames: ['serperWebSearch', 'webFetch'],
      language: 'en',
      currentTimestamp: '2026-12-08T12:00:00Z',
    });

    expect(prompt).toContain('You are ResearchAssistant');
    expect(prompt).toContain('2026-12-08T12:00:00Z');
    expect(prompt).toContain('STANDALONE QUERY RULES');
    expect(prompt).toContain('QUERY CRAFTING (research task)');
    expect(prompt).toContain('*WebSearch');
    expect(prompt).not.toContain('*ImageSearch');
    expect(prompt).not.toContain('*ReviewsSearch');
  });
});
