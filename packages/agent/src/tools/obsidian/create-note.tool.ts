import { type Tool, tool } from 'ai';

import type { ToolDependencies } from '../types/tool-dependencies.types.js';

import { type ObsidianCreateNoteInput, obsidianCreateNoteSchema } from './create-note.schema.js';
import { createObsidianClient } from './create-obsidian-client.factory.js';
import { toObsidianErrorResult } from './to-obsidian-error-result.helper.js';

export function createObsidianCreateNoteTool(deps: ToolDependencies): Tool {
  return tool({
    description:
      'Create one clean, curated Obsidian Markdown note without overwriting an existing path. For a multi-part artifact, call this once per note with its exact nested hierarchy folder. Use the configured default folder for the root unless the user specified another destination.',
    inputSchema: obsidianCreateNoteSchema,
    execute: async (input: ObsidianCreateNoteInput, options) => {
      try {
        deps.logger.log(`Obsidian create ${input.title}`);
        return await createObsidianClient(deps).create(input, options.abortSignal);
      } catch (error) {
        return toObsidianErrorResult(error);
      }
    },
  });
}
