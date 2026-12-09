import type { ObsidianResult } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type {
  MapObsidianResultParams,
  ObsidianToolEnvelope,
} from './map-obsidian-result.helper.types.js';

/** Map actual vault outcomes without claiming success from model prose. */
export function mapObsidianResult(
  params: MapObsidianResultParams,
): ObsidianResult {
  const notes: ObsidianResult['notes'] = [];
  for (const result of params.toolResults) {
    const value = result.result as ObsidianToolEnvelope;

    if (value.ok === false && value.code !== 'already_exists')
      throw new Error(
        value.message ?? value.code ?? 'Obsidian operation failed',
      );

    notes.push(...readObsidianNotes(result, value));
  }

  return {
    status: params.clarification
      ? 'clarification'
      : notes.length > 0
        ? 'completed'
        : 'no_action',
    notes: notes.slice(0, 64),
    ...(params.clarification ? { clarification: params.clarification } : {}),
    ...(typeof params.workingNotePath === 'string'
      ? { workingNotePath: params.workingNotePath }
      : {}),
    ...(params.conversationFolder
      ? { conversationFolder: params.conversationFolder }
      : {}),
  };
}

/** Read bounded note paths and confirmed operations from one structured envelope. */
function readObsidianNotes(
  result: ToolResult,
  value: ObsidianToolEnvelope,
): ObsidianResult['notes'] {
  if (result.toolName === 'obsidianSearchNotes') {
    return (value.results ?? []).flatMap((match) =>
      typeof match.path === 'string'
        ? [{ path: match.path, operation: 'read' as const }]
        : [],
    );
  }

  if (result.toolName === 'obsidianReadNote')
    return value.path ? [{ path: value.path, operation: 'read' }] : [];

  if (!value.path) return [];

  const operation = readConfirmedOperation(result.toolName, value);
  return operation ? [{ path: value.path, operation }] : [];
}

/** Return only operations whose provider result confirms execution. */
function readConfirmedOperation(
  toolName: string,
  value: ObsidianToolEnvelope,
): ObsidianResult['notes'][number]['operation'] | undefined {
  if (toolName === 'obsidianCreateNote' && value.created === true)
    return 'create';

  if (toolName === 'obsidianUpdateNote' && value.updated === true)
    return 'update';

  if (toolName === 'obsidianDeleteNote' && value.deleted === true)
    return 'delete';

  if (toolName === 'obsidianOpenNote' && value.opened === true) return 'open';
  return undefined;
}
