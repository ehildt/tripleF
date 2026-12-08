import type { ToolName } from '@triplef/agent/schemas';

/** Explicit vault writes are withheld from research and enable curation. */
export const OBSIDIAN_WRITE_TOOL_NAMES: readonly ToolName[] = [
  'obsidianCreateNote',
  'obsidianUpdateNote',
  'obsidianDeleteNote',
];

/** Maximum model/tool rounds available to the post-research curation wave. */
export const OBSIDIAN_CURATION_MAX_STEPS = 5;
