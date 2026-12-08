import {
  normalizeObsidianFolder,
  normalizeObsidianNotePath,
} from '@triplef/obsidian-api';
import type { ToolSet } from 'ai';

import type { GuardAutonomousObsidianToolsOptions } from './guard-autonomous-obsidian-tools.helper.types.js';

/** Create-note input fields inspected by the autonomous destination guard. */
interface ObsidianCreateInput {
  /** Requested destination folder; defaults to the configured root. */
  folder?: string;
}

/** Update-note input fields inspected by the autonomous destination guard. */
interface ObsidianUpdateInput {
  /** Vault-relative note path requested for update. */
  path: string;
}

function invalidDestination(path?: string) {
  return {
    ok: false as const,
    code: 'invalid_path' as const,
    message:
      'Autonomous Obsidian edits must stay under the configured or established conversation folder, except for the bound working note',
    path,
  };
}

/** Enforce green-mode destination policy even if the model ignores its prompt. */
export function guardAutonomousObsidianTools(
  tools: ToolSet,
  options: GuardAutonomousObsidianToolsOptions,
): ToolSet {
  if (!options.autoSave) return tools;
  const root = normalizeObsidianFolder(options.defaultFolder);
  const underRoot = (path: string) =>
    !root || path === root || path.startsWith(`${root}/`);
  const conversationFolder = options.conversationFolder
    ? normalizeObsidianFolder(options.conversationFolder)
    : undefined;
  const underConversationFolder = (path: string) =>
    conversationFolder !== undefined &&
    (path === conversationFolder || path.startsWith(`${conversationFolder}/`));
  const explicitCreate = options.intentTools.includes('obsidianCreateNote');
  const explicitUpdate = options.intentTools.includes('obsidianUpdateNote');
  const guarded: ToolSet = { ...tools };
  const workingNote = options.workingNotePath
    ? normalizeObsidianNotePath(options.workingNotePath)
    : undefined;

  const create = guarded.obsidianCreateNote;
  if (!explicitCreate && create?.execute) {
    const execute = create.execute;
    guarded.obsidianCreateNote = {
      ...create,
      execute: async (input: unknown, executionOptions) => {
        const values = input as ObsidianCreateInput;
        const folder = normalizeObsidianFolder(
          values.folder ?? options.defaultFolder,
        );
        if (!underRoot(folder) && !underConversationFolder(folder))
          return invalidDestination(folder);
        return execute(values, executionOptions);
      },
    };
  }

  const update = guarded.obsidianUpdateNote;
  if (!explicitUpdate && update?.execute) {
    const execute = update.execute;
    guarded.obsidianUpdateNote = {
      ...update,
      execute: async (input: unknown, executionOptions) => {
        const values = input as ObsidianUpdateInput;
        const path = normalizeObsidianNotePath(values.path);
        if (
          !underRoot(path) &&
          !underConversationFolder(path) &&
          path !== workingNote
        ) {
          return invalidDestination(path);
        }
        return execute(values, executionOptions);
      },
    };
  }
  return guarded;
}
