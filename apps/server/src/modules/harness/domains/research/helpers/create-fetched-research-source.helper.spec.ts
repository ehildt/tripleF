import { createFetchedResearchSource } from './create-fetched-research-source.helper.js';

describe('createFetchedResearchSource', () => {
  it('normalizes and truncates fetched page content', () => {
    const content = 'x'.repeat(70_000);
    expect(
      createFetchedResearchSource({
        toolName: 'brightDataWebpageScrape',
        result: { url: 'https://example.com/doc', content },
      }),
    ).toEqual({
      url: 'https://example.com/doc',
      content: content.slice(0, 65_536),
    });
  });

  it.each([
    { toolName: 'serperWebSearch', result: { url: 'https://example.com' } },
    {
      toolName: 'webFetch',
      result: { url: 'ftp://example.com', content: 'x' },
    },
    { toolName: 'webFetch', result: { url: 'https://example.com' } },
    {
      toolName: 'webFetch',
      result: { url: 'https://example.com', content: '' },
    },
  ])('rejects an ineligible fetched result', (entry) => {
    expect(createFetchedResearchSource(entry)).toBeUndefined();
  });
});
