import { describe, expect, it } from 'vitest';

import { buildMediaWorkerPrompt } from './media-worker.prompt.js';

describe('buildMediaWorkerPrompt', () => {
  it('contains media-only query, count, and creator guidance', () => {
    const prompt = buildMediaWorkerPrompt({
      task: 'Find official media',
      toolNames: ['serperImageSearch', 'youtubeVideoSearch'],
      language: 'en',
      currentTimestamp: '2026-12-08T12:00:00Z',
      imageCount: 6,
      videoCount: 4,
      contentCreator: 'Example Channel',
    });

    expect(prompt).toContain('You are MediaAssistant');
    expect(prompt).toContain('Retrieve 6 image(s) in total');
    expect(prompt).toContain('Retrieve 4 video(s) in total');
    expect(prompt).toContain('Example Channel');
    expect(prompt).toContain('QUERY CRAFTING (media task)');
    expect(prompt).not.toContain('*ReviewsSearch');
    expect(prompt).not.toContain('*ShoppingSearch');
  });

  it('uses provider defaults when counts are omitted', () => {
    const prompt = buildMediaWorkerPrompt({
      task: 'Find images',
      toolNames: ['serperImageSearch'],
      currentTimestamp: '2026-12-08T12:00:00Z',
    });

    expect(prompt).toContain('default image count');
    expect(prompt).toContain('default video count');
  });
});
