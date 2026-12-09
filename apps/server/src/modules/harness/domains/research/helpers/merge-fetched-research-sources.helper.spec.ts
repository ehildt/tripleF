import type { ResearchResult } from '@triplef/agent/schemas';

import { mergeFetchedResearchSources } from './merge-fetched-research-sources.helper.js';

describe('mergeFetchedResearchSources', () => {
  it('updates matching sources and appends new ones without mutating inputs', () => {
    const sources: ResearchResult['sources'] = [
      { url: 'https://example.com/a', title: 'Article A' },
    ];

    const merged = mergeFetchedResearchSources(sources, [
      {
        toolName: 'webFetch',
        result: { url: 'https://example.com/a', content: 'Fetched A' },
      },
      {
        toolName: 'webFetch',
        result: { url: 'https://example.com/b', content: 'Fetched B' },
      },
    ]);

    expect(merged).toEqual([
      {
        url: 'https://example.com/a',
        title: 'Article A',
        content: 'Fetched A',
      },
      { url: 'https://example.com/b', content: 'Fetched B' },
    ]);
    expect(sources).toEqual([
      { url: 'https://example.com/a', title: 'Article A' },
    ]);
    expect(merged[0]).not.toBe(sources[0]);
  });

  it('updates an existing source at the budget but does not append another', () => {
    const sources: ResearchResult['sources'] = Array.from(
      { length: 64 },
      (_, index) => ({ url: `https://example.com/${index}` }),
    );

    const merged = mergeFetchedResearchSources(sources, [
      {
        toolName: 'webFetch',
        result: { url: 'https://example.com/0', content: 'Updated' },
      },
      {
        toolName: 'webFetch',
        result: { url: 'https://example.com/new', content: 'Excluded' },
      },
    ]);

    expect(merged).toHaveLength(64);
    expect(merged[0].content).toBe('Updated');
    expect(merged.some(({ url }) => url === 'https://example.com/new')).toBe(
      false,
    );
  });
});
