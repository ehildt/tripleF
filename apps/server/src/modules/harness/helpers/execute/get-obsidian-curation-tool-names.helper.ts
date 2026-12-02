import {
  AUTONOMOUS_OBSIDIAN_TOOL_NAMES,
  OBSIDIAN_TOOL_NAMES,
  type ToolName,
} from '@triplef/agent/schemas';

import { shouldDeferObsidianOpen } from './should-defer-obsidian-open.helper.js';

/** Green offers autonomous CRUD-minus-delete; explicit writes add delete. */
export function getObsidianCurationToolNames(
  autoSave: boolean,
  intentTools: readonly ToolName[],
): ToolName[] {
  const names = new Set<ToolName>();
  if (autoSave) {
    for (const name of AUTONOMOUS_OBSIDIAN_TOOL_NAMES) names.add(name);
  } else {
    names.add('obsidianSearchNotes');
    names.add('obsidianReadNote');
  }
  for (const name of intentTools) {
    if (
      (name !== 'obsidianOpenNote' || shouldDeferObsidianOpen(intentTools)) &&
      OBSIDIAN_TOOL_NAMES.some((obsidianName) => obsidianName === name)
    ) {
      names.add(name);
    }
  }
  return [...names];
}
