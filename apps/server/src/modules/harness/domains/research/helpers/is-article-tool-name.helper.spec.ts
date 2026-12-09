import { isArticleToolName } from './is-article-tool-name.helper.js';

describe('isArticleToolName', () => {
  it.each([
    'serperShoppingSearch',
    'serperReviewsSearch',
    'serperPlacesSearch',
    'serperImageSearch',
    'serperVideoSearch',
    'youtubeVideoSearch',
  ])('rejects dedicated non-article tool %s', (toolName) => {
    expect(isArticleToolName(toolName)).toBe(false);
  });

  it.each([
    'serperWebSearch',
    'serperNewsSearch',
    'webFetch',
    'encyclopedia-read',
  ])('accepts article-producing tool %s', (toolName) => {
    expect(isArticleToolName(toolName)).toBe(true);
  });
});
