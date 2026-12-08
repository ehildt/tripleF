import { describe, expect, it } from 'vitest';

import { buildPlacesWorkerPrompt } from './places-worker.prompt.js';

describe('buildPlacesWorkerPrompt', () => {
  it('contains local-search and business-review guidance only', () => {
    const prompt = buildPlacesWorkerPrompt({
      task: 'Find and review a place',
      toolNames: ['serperPlacesSearch', 'serperBusinessReviewsSearch'],
      language: 'en',
      currentTimestamp: '2026-12-08T12:00:00Z',
    });

    expect(prompt).toContain('You are PlacesAssistant');
    expect(prompt).toContain('QUERY CRAFTING (places task)');
    expect(prompt).toContain('*PlacesSearch');
    expect(prompt).toContain('*ReviewsSearch');
    expect(prompt).not.toContain('*ImageSearch');
    expect(prompt).not.toContain('*ShoppingSearch');
  });
});
