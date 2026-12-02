import { type Tool, tool } from 'ai';

import type { ToolDependencies } from '../types/tool-dependencies.types.js';

import { createObsidianClient } from './create-obsidian-client.factory.js';
import { toObsidianErrorResult } from './to-obsidian-error-result.helper.js';
import { type ObsidianUpdateNoteInput, obsidianUpdateNoteSchema } from './update-note.schema.js';

export function createObsidianUpdateNoteTool(deps: ToolDependencies): Tool {
  return tool({
    description:
      'Update an Obsidian note with its latest read revision. Prefer targeted heading/frontmatter patches over whole-note replacement. A 412 conflict means re-read and preserve the user’s latest edits; never force-overwrite.',
    inputSchema: obsidianUpdateNoteSchema,
    execute: async (input: ObsidianUpdateNoteInput, options) => {
      try {
        deps.logger.log(`Obsidian update ${input.path} (${input.mode})`);
        return await createObsidianClient(deps).update(input, options.abortSignal);
      } catch (error) {
        return toObsidianErrorResult(error, input.path);
      }
    },
  });
}
