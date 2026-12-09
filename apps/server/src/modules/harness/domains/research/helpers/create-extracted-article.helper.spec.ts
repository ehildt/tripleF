import { createExtractedArticle } from './create-extracted-article.helper.js';

describe('createExtractedArticle', () => {
  it('normalizes a link result and retains a trusted preview image', () => {
    expect(
      createExtractedArticle({
        title: 'A real article',
        description: 'Fallback excerpt',
        link: 'https://example.com/story',
        source: 'Example News',
        date: '2026-01-01',
        imageUrl: 'https://example.com/preview.jpg',
      }),
    ).toEqual({
      title: 'A real article',
      snippet: 'Fallback excerpt',
      url: 'https://example.com/story',
      sourceName: 'Example News',
      date: '2026-01-01',
      imageUrl: 'https://example.com/preview.jpg',
    });
  });

  it('drops an untrusted preview image', () => {
    expect(
      createExtractedArticle({
        url: 'https://example.com/story',
        imageUrl: 'ftp://example.com/image.jpg',
      })?.imageUrl,
    ).toBe('');
  });

  it('returns undefined without a result URL', () => {
    expect(createExtractedArticle({ title: 'No destination' })).toBeUndefined();
  });
});
