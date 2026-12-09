import { deriveArticleSourceName } from './derive-article-source-name.helper.js';

describe('deriveArticleSourceName', () => {
  it('prefers an explicit publisher name over hostname derivation', () => {
    expect(
      deriveArticleSourceName('https://example.com/story', 'Example News'),
    ).toBe('Example News');
  });

  it('derives the registrable name from common editorial subdomains', () => {
    expect(
      deriveArticleSourceName('https://news.example.com/story', 'serper'),
    ).toBe('example');
    expect(deriveArticleSourceName('https://amp.example.com/story')).toBe(
      'example',
    );
  });

  it('removes www and falls back to the first hostname part', () => {
    expect(deriveArticleSourceName('https://www.example.com/story')).toBe(
      'example',
    );
  });

  it('returns the raw fallback for an invalid URL', () => {
    expect(deriveArticleSourceName('invalid', 'serper')).toBe('serper');
    expect(deriveArticleSourceName('invalid')).toBe('');
  });
});
