import type { ToolName } from '@triplef/agent/schemas';

import { OBSIDIAN_WRITE_TOOL_NAMES } from '../../constants/obsidian-curation.constant.js';

/** Whether explicit writes or autonomous mode require a curation wave. */
export function shouldRunObsidianCuration(
  autoSave: boolean,
  intentTools: readonly ToolName[],
): boolean {
  return (
    autoSave ||
    intentTools.some((name) => OBSIDIAN_WRITE_TOOL_NAMES.includes(name))
  );
}
