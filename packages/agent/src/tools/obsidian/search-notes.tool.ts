import { type Tool, tool } from 'ai';

import type { ToolDependencies } from '../types/tool-dependencies.types.js';

import { createObsidianClient } from './create-obsidian-client.factory.js';
import { type ObsidianSearchNotesInput, obsidianSearchNotesSchema } from './search-notes.schema.js';
import { toObsidianErrorResult } from './to-obsidian-error-result.helper.js';

export function createObsidianSearchNotesTool(deps: ToolDependencies): Tool {
  return tool({
    description:
      'Search the connected Obsidian vault for Markdown notes. Returns bounded paths, scores, and snippets; read a selected note for its full current content.',
    inputSchema: obsidianSearchNotesSchema,
    execute: async (input: ObsidianSearchNotesInput, options) => {
      try {
        deps.logger.log(`Obsidian search for "${input.query}"`);
        return await createObsidianClient(deps).search(input, options.abortSignal);
      } catch (error) {
        return toObsidianErrorResult(error);
      }
    },
  });
}
