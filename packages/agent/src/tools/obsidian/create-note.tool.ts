import { type Tool, tool } from 'ai';

import type { ToolDependencies } from '../types/tool-dependencies.types.js';

import { type ObsidianCreateNoteInput, obsidianCreateNoteSchema } from './create-note.schema.js';
import { createObsidianClient } from './create-obsidian-client.factory.js';
import { resolveObsidianRootConversationFolder } from './resolve-obsidian-root-conversation-folder.helper.js';
import { toObsidianErrorResult } from './to-obsidian-error-result.helper.js';

export function createObsidianCreateNoteTool(deps: ToolDependencies): Tool {
  return tool({
    description:
      'Create one clean, curated Obsidian Markdown note without overwriting an existing path. Search by title and topic first and never create numeric, copy, random, or date-suffixed duplicates. For a new conversation artifact, first create its <Topic> Overview.md inside <Topic> - <conversationId> with conversationRoot true. For subsequent notes, use the established conversation folder and omit conversationRoot. A note basename must differ from every destination folder segment.',
    inputSchema: obsidianCreateNoteSchema,
    execute: async (input: ObsidianCreateNoteInput, options) => {
      try {
        deps.logger.log(`Obsidian create ${input.title}`);
        const { conversationRoot, ...note } = input;
        const result = await createObsidianClient(deps).create(note, options.abortSignal);
        const conversationFolder = resolveObsidianRootConversationFolder(result.path, conversationRoot);
        return conversationFolder ? { ...result, conversationFolder } : result;
      } catch (error) {
        const result = toObsidianErrorResult(error);
        const conversationFolder = result.path
          ? resolveObsidianRootConversationFolder(result.path, input.conversationRoot)
          : undefined;
        return result.code === 'already_exists' && conversationFolder ? { ...result, conversationFolder } : result;
      }
    },
  });
}
