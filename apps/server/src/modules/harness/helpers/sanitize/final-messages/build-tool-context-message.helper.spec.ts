import { describe, expect, it } from 'vitest';

import type { SourceContextResult } from '../../../services/sanitize/source-context.service.types.js';

import { buildToolContextMessage } from './build-tool-context-message.helper.js';

interface ToolContextView {
  contentCreator?: string;
  availableImages: unknown[];
  availableVideos: unknown[];
  references: unknown[];
  imageTargetCount: number;
  videoTargetCount: number;
  mediaInstructions: string[];
}

function createSources(
  overrides: Partial<SourceContextResult> = {},
): SourceContextResult {
  return {
    images: [],
    videos: [],
    articles: [],
    references: [],
    shopOffers: [],
    reviews: [],
    places: [],
    internationalArticles: [],
    internationalVideos: [],
    ...overrides,
  };
}

function parseContext(message: ReturnType<typeof buildToolContextMessage>) {
  return JSON.parse(
    String(message.content).replace('[TOOL CONTEXT — DO NOT OUTPUT]\n', ''),
  ) as ToolContextView;
}

describe('buildToolContextMessage', () => {
  it('serializes deduped media and explicit target counts', () => {
    const parsed = parseContext(
      buildToolContextMessage({
        intent: {
          template: 'article',
          imageCount: 3,
          videoCount: 2,
          contentCreator: 'Channel',
        },
        sources: createSources({
          images: [
            { imageUrl: 'https://img.com/a.jpg' },
            { imageUrl: 'https://img.com/a.jpg' },
            { imageUrl: 'https://img.com/b.jpg' },
          ],
          videos: [{ videoUrl: 'https://youtu.be/dQw4w9WgXcQ' }],
        }),
      }),
    );

    expect(parsed.contentCreator).toBe('Channel');
    expect(parsed.availableImages).toHaveLength(2);
    expect(parsed.availableVideos).toHaveLength(1);
    expect(parsed.imageTargetCount).toBe(3);
    expect(parsed.videoTargetCount).toBe(2);
  });

  it('renders selected and raw reference guidance', () => {
    const selected = parseContext(
      buildToolContextMessage({
        sources: createSources({
          references: [{ content: 'reference' }],
          referencesSelection: { considered: 10, selected: 3 },
        }),
      }),
    );
    const raw = parseContext(
      buildToolContextMessage({
        sources: createSources({ references: [{ content: 'reference' }] }),
      }),
    );

    expect(selected.mediaInstructions.join(' ')).toContain(
      'selected from 10 fetched passages',
    );
    expect(raw.mediaInstructions.join(' ')).toContain(
      'raw non-search tool results',
    );
  });
});
