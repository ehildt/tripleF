const SEARCH_LIKE_TOOL_SUFFIXES = [
  'ImageSearch',
  'VideoSearch',
  'NewsSearch',
  'WebSearch',
  'ShoppingSearch',
  'ReviewsSearch',
  'PlacesSearch',
];

/** Check whether a tool returns search links rather than fetched source content. */
export function isSearchLikeToolName(toolName: string): boolean {
  return SEARCH_LIKE_TOOL_SUFFIXES.some((suffix) => toolName.endsWith(suffix));
}
