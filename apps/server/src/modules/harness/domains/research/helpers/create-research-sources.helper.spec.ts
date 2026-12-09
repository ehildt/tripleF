import { createResearchSources } from './create-research-sources.helper.js';

describe('createResearchSources', () => {
  it('keeps only absolute HTTP article URLs', () => {
    expect(
      createResearchSources([
        {
          toolName: 'serperWebSearch',
          result: {
            results: [
              { title: 'Valid', url: 'https://example.com/story' },
              { title: 'Invalid', url: 'ftp://example.com/story' },
              { title: 'Missing' },
            ],
          },
        },
      ]),
    ).toEqual([
      expect.objectContaining({
        title: 'Valid',
        url: 'https://example.com/story',
      }),
    ]);
  });

  it('retains at most 64 article sources', () => {
    const sources = createResearchSources([
      {
        toolName: 'serperWebSearch',
        result: {
          results: Array.from({ length: 65 }, (_, index) => ({
            title: `Article ${index}`,
            url: `https://example.com/${index}`,
          })),
        },
      },
    ]);

    expect(sources).toHaveLength(64);
    expect(sources[0].title).toBe('Article 0');
    expect(sources[63].title).toBe('Article 63');
  });
});
