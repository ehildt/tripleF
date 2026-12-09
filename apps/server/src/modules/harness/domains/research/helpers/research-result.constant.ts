/** Bounds applied to public Research source metadata and fetched content. */
export const RESEARCH_SOURCE_BOUNDS = {
  /** Maximum number of sources retained in one result. */
  sourceCount: 64,
  /** Maximum source URL length. */
  urlChars: 2048,
  /** Maximum article title length. */
  titleChars: 512,
  /** Maximum search-result excerpt length. */
  snippetChars: 8000,
  /** Maximum publisher/source display-name length. */
  sourceChars: 256,
  /** Maximum provider publication-date representation length. */
  publishedAtChars: 128,
  /** Maximum fetched page content length. */
  fetchedContentChars: 65_536,
} as const;
