import type { ObsidianOperation, ToolName } from '@triplef/agent/schemas';

const OBSIDIAN_TOOL_BY_OPERATION: Readonly<
  Record<ObsidianOperation, ToolName | undefined>
> = {
  create: 'obsidianCreateNote',
  update: 'obsidianUpdateNote',
  delete: 'obsidianDeleteNote',
  open: 'obsidianOpenNote',
  read: undefined,
};

/** Map typed operation grants to Obsidian tools; read/search support every operation. */
export function getObsidianCurationToolNames(
  operations: readonly ObsidianOperation[],
): ToolName[] {
  const names = new Set<ToolName>(['obsidianSearchNotes', 'obsidianReadNote']);

  for (const operation of operations) {
    const toolName = OBSIDIAN_TOOL_BY_OPERATION[operation];
    if (toolName) names.add(toolName);
  }

  return [...names];
}
