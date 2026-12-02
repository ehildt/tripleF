import { type Tool, tool } from 'ai';

import type { ToolDependencies } from '../types/tool-dependencies.types.js';

import { createObsidianClient } from './create-obsidian-client.factory.js';
import { type ObsidianReadNoteInput, obsidianReadNoteSchema } from './read-note.schema.js';
import { toObsidianErrorResult } from './to-obsidian-error-result.helper.js';

export function createObsidianReadNoteTool(deps: ToolDependencies): Tool {
  return tool({
    description:
      'Read the latest Obsidian Markdown content and revision. Always read before updating or deleting. Optionally retrieve the document map for targeted heading/frontmatter edits.',
    inputSchema: obsidianReadNoteSchema,
    execute: async (input: ObsidianReadNoteInput, options) => {
      try {
        deps.logger.log(`Obsidian read ${input.path}`);
        return await createObsidianClient(deps).read(input, options.abortSignal);
      } catch (error) {
        return toObsidianErrorResult(error, input.path);
      }
    },
  });
}
