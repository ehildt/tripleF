import type { ObsidianToolCategory } from './resolve-obsidian-tool-category.helper.types.js';

/** Stable tool-activity category used for grouping parallel client activity. */
export type ToolCategory =
  | 'memoryRecall'
  | 'memoryDelete'
  | 'knowledgeSearch'
  | 'knowledgeRead'
  | 'web'
  | 'images'
  | 'videos'
  | 'news'
  | 'shopping'
  | 'reviews'
  | 'places'
  | 'fetch'
  | 'variants'
  | 'market'
  | ObsidianToolCategory
  | 'other';
