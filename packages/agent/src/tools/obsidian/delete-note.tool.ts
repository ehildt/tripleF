import { type Tool, tool } from 'ai';

import type { ToolDependencies } from '../types/tool-dependencies.types.js';

import { createObsidianClient } from './create-obsidian-client.factory.js';
import { type ObsidianDeleteNoteInput, obsidianDeleteNoteSchema } from './delete-note.schema.js';
import { toObsidianErrorResult } from './to-obsidian-error-result.helper.js';

export function createObsidianDeleteNoteTool(deps: ToolDependencies): Tool {
  return tool({
    description:
      'Move one explicitly user-selected Obsidian note to trash using a fresh read revision. Never use autonomously, never permanently delete, and stop on a revision conflict.',
    inputSchema: obsidianDeleteNoteSchema,
    execute: async (input: ObsidianDeleteNoteInput, options) => {
      try {
        deps.logger.log(`Obsidian delete ${input.path} (trash)`);
        return await createObsidianClient(deps).delete(input.path, input.version, options.abortSignal);
      } catch (error) {
        return toObsidianErrorResult(error, input.path);
      }
    },
  });
}
