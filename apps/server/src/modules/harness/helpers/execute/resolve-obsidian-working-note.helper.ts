import type { ToolResult } from '@triplef/ai-sdk';

import type { ObsidianWorkingNoteResult } from './resolve-obsidian-working-note.helper.types.js';
import { resolveObsidianWorkingNoteResult } from './resolve-obsidian-working-note-result.helper.js';

/** undefined means no change; null clears a confirmed missing/deleted binding. */
export function resolveObsidianWorkingNote(
  intentTools: readonly string[],
  toolResults: ToolResult[],
  currentPath?: string,
): string | null | undefined {
  const explicit = new Set(intentTools);
  for (const result of toolResults) {
    if (!explicit.has(result.toolName)) continue;
    const value = result.result as ObsidianWorkingNoteResult | undefined;
    if (!value || typeof value !== 'object') continue;
    const resolution = resolveObsidianWorkingNoteResult(
      result.toolName,
      value,
      currentPath,
    );
    if (resolution !== undefined) return resolution;
  }
  return undefined;
}
