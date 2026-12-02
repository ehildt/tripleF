import {
  ALL_TOOL_NAMES,
  OBSIDIAN_TOOL_NAMES,
  TOOL_DESCRIPTIONS,
} from '../../../schemas/helpers/tools/tool-registry.constant.js';

/**
 * Formats a complete tool availability catalog for the intent classifier.
 * Every known tool is listed with an enabled flag so the model knows exactly
 * which concrete tool names it may emit in the tools array.
 */
export function formatToolAvailabilityCatalog(enabledToolNames: readonly string[]): string[] {
  const enabledSet = new Set(enabledToolNames);
  const lines: string[] = ['AVAILABLE TOOLS — emit ONLY exact tool names with enabled: true in the tools array:'];

  for (const name of ALL_TOOL_NAMES) {
    const enabled = enabledSet.has(name);
    // Obsidian is configuration-gated: disabled/incomplete integrations add
    // no vocabulary or prompt entries at all, unlike legacy catalog rows.
    if (!enabled && (OBSIDIAN_TOOL_NAMES as readonly string[]).includes(name)) {
      continue;
    }
    const description = enabled ? (TOOL_DESCRIPTIONS[name] ?? 'No description') : 'not available';
    lines.push(`  - ${name}: enabled=${enabled}${enabled ? ` — ${description}` : ''}`);
  }

  return lines;
}
