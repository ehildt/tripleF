import type { ToolSet } from 'ai';

import { resolveToolCategory } from '../tools/resolve-tool-category.helper.js';

import { redactObsidianToolInput } from './redact-obsidian-tool-input.helper.js';
import type { ToolExecutionEventHandler } from './wrap-tools-with-execution-events.helper.types.js';

/** Pull public lookup text out of a tool input for call correlation and, for
 * search categories, display. Fetched URLs correlate parallel page reads but
 * stay hidden from the label; memory inputs deliberately have no fallback. */
function extractToolQuery(input: unknown): string | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const values = input as Record<string, unknown>;
  const query = values.query ?? values.url ?? values.path;
  return typeof query === 'string' && query.trim() ? query.trim() : undefined;
}

/** Emit start/done/error events around model-invoked and direct tool calls. */
export function wrapToolsWithExecutionEvents(
  tools: ToolSet,
  onToolEvent?: ToolExecutionEventHandler,
): ToolSet {
  if (!onToolEvent) return tools;

  const wrapped: ToolSet = {};
  for (const [name, tool] of Object.entries(tools)) {
    const execute = tool.execute;
    if (!execute) {
      wrapped[name] = tool;
      continue;
    }
    const category = resolveToolCategory(name);
    wrapped[name] = {
      ...tool,
      execute: async (input, options) => {
        const publicInput = name.startsWith('obsidian')
          ? redactObsidianToolInput(input)
          : input;
        onToolEvent({
          name,
          category,
          query: extractToolQuery(input),
          input: publicInput,
          status: 'start',
        });
        try {
          const result = await execute(input, options);
          onToolEvent({
            name,
            category,
            query: extractToolQuery(input),
            input: publicInput,
            status: 'done',
          });
          return result;
        } catch (error) {
          onToolEvent({
            name,
            category,
            query: extractToolQuery(input),
            input: publicInput,
            status: 'error',
          });
          throw error;
        }
      },
    };
  }
  return wrapped;
}
