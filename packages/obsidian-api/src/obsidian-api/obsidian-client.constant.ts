/** Maximum whole-note body size accepted by the safe read operation. */
export const MAX_NOTE_CHARS = 200_000;

/** Maximum response size for server-info and pre-open document-map requests. */
export const MAX_METADATA_RESPONSE_BYTES = 100_000;

/** Maximum response size retained for whole-note Markdown reads. */
export const MAX_READ_RESPONSE_BYTES = 1_000_000;

/** Default maximum files requested from the simple-search endpoint. */
export const DEFAULT_SEARCH_MAX_RESULTS = 20;

/** Default maximum matches requested per file from simple search. */
export const DEFAULT_SEARCH_MAX_MATCHES_PER_FILE = 5;

/** Default surrounding context size requested for each search match. */
export const DEFAULT_SEARCH_CONTEXT_LENGTH = 200;

/** Stable messages for HTTP failures without response-specific interpolation. */
export const OBSIDIAN_STATUS_ERROR_MESSAGES = {
  invalid_input: 'Obsidian rejected the request',
  unauthorized: 'Obsidian rejected the API key',
  forbidden: 'Obsidian refused access to this path',
  not_found: 'Obsidian note was not found',
  already_exists: 'Obsidian note already exists',
  revision_conflict: 'Obsidian note changed; re-read it before retrying',
} as const;
