const NON_ARTICLE_TOOL_SUFFIXES = [
  'ShoppingSearch',
  'ReviewsSearch',
  'PlacesSearch',
  'ImageSearch',
  'VideoSearch',
];

/** Check whether a tool produces article-like results rather than dedicated domain data. */
export function isArticleToolName(toolName: string): boolean {
  return !NON_ARTICLE_TOOL_SUFFIXES.some((suffix) => toolName.endsWith(suffix));
}
