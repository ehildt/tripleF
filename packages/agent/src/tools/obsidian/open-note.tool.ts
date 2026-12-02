import { type Tool, tool } from 'ai';

import type { ToolDependencies } from '../types/tool-dependencies.types.js';

import { createObsidianClient } from './create-obsidian-client.factory.js';
import { type ObsidianOpenNoteInput, obsidianOpenNoteSchema } from './open-note.schema.js';
import { toObsidianErrorResult } from './to-obsidian-error-result.helper.js';

export function createObsidianOpenNoteTool(deps: ToolDependencies): Tool {
  return tool({
    description:
      'Open an existing note in the connected Obsidian UI after verifying it exists. Only use when the user explicitly asks to open a note; never use as an implicit create operation.',
    inputSchema: obsidianOpenNoteSchema,
    execute: async (input: ObsidianOpenNoteInput, options) => {
      try {
        deps.logger.log(`Obsidian open ${input.path}`);
        return await createObsidianClient(deps).open(input.path, input.newLeaf, options.abortSignal);
      } catch (error) {
        return toObsidianErrorResult(error, input.path);
      }
    },
  });
}
