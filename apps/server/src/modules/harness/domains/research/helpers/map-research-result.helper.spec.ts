import { describe, expect, it } from 'vitest';

import { mapResearchResult } from './map-research-result.helper.js';

describe('mapResearchResult', () => {
  it('combines compact search metadata with bounded fetched content', () => {
    const longContent = 'x'.repeat(70_000);

    expect(
      mapResearchResult([
        {
          toolName: 'serperWebSearch',
          result: {
            results: [
              {
                title: 'Node.js',
                snippet: 'Release information',
                url: 'https://nodejs.org/',
                source: 'serper',
              },
            ],
            rawProviderField: 'excluded',
          },
        },
        {
          toolName: 'webFetch',
          result: { url: 'https://nodejs.org/', content: longContent },
        },
      ]),
    ).toEqual({
      sources: [
        {
          url: 'https://nodejs.org/',
          title: 'Node.js',
          snippet: 'Release information',
          source: 'nodejs',
          publishedAt: '',
          content: longContent.slice(0, 65_536),
        },
      ],
    });
  });

  it('adds a fetched source when no search snippet preceded it', () => {
    expect(
      mapResearchResult([
        {
          toolName: 'brightDataWebpageScrape',
          result: { url: 'https://example.com/a', content: 'Article body' },
        },
      ]),
    ).toEqual({
      sources: [{ url: 'https://example.com/a', content: 'Article body' }],
    });
  });
});
