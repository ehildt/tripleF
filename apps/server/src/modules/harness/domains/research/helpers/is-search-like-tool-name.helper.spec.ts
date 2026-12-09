import { isSearchLikeToolName } from './is-search-like-tool-name.helper.js';

describe('isSearchLikeToolName', () => {
  it.each([
    'serperImageSearch',
    'serperVideoSearch',
    'serperNewsSearch',
    'serperWebSearch',
    'serperShoppingSearch',
    'serperReviewsSearch',
    'serperPlacesSearch',
  ])('identifies search-list tool %s', (toolName) => {
    expect(isSearchLikeToolName(toolName)).toBe(true);
  });

  it.each(['webFetch', 'memory-partition-recall', 'encyclopedia-read'])(
    'accepts fetched or structured tool %s',
    (toolName) => {
      expect(isSearchLikeToolName(toolName)).toBe(false);
    },
  );
});
