import { resolveObsidianToolCategory } from './resolve-obsidian-tool-category.helper.js';
import type { ObsidianToolCategory } from './resolve-obsidian-tool-category.helper.types.js';

type StaticToolCategory = 'variants' | 'market' | ObsidianToolCategory;

/** Resolve categories determined by a stable name or prefix, before regexes. */
export function resolveStaticToolCategory(
  toolName: string,
): StaticToolCategory | undefined {
  if (toolName.startsWith('request')) return 'variants';
  if (toolName.startsWith('eodhd')) return 'market';
  return resolveObsidianToolCategory(toolName);
}
