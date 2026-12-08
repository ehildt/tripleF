import { normalizeObsidianFolder } from '@triplef/obsidian-api';

import type {
  ObsidianConversationFolderResult,
  ResolveObsidianConversationFolderOptions,
} from './resolve-obsidian-conversation-folder.helper.types.js';

/** Adopt a confirmed, correctly suffixed direct child of the configured vault root. */
export function resolveObsidianConversationFolder(
  options: ResolveObsidianConversationFolderOptions,
): string | undefined {
  const { currentFolder, defaultFolder, conversationId } = options;
  if (currentFolder || !conversationId) return undefined;
  const suffix = ` - ${conversationId}`;
  let root: string;
  try {
    root = normalizeObsidianFolder(defaultFolder);
  } catch {
    return undefined;
  }
  const prefix = root ? `${root}/` : '';

  for (const result of options.toolResults) {
    if (result.toolName !== 'obsidianCreateNote') continue;
    const value = result.result as ObsidianConversationFolderResult | undefined;
    const confirmed =
      value?.created === true || value?.code === 'already_exists';
    if (!confirmed || !value?.conversationFolder) continue;

    let folder: string;
    try {
      folder = normalizeObsidianFolder(value.conversationFolder);
    } catch {
      continue;
    }
    if (!folder.startsWith(prefix)) continue;
    const conversationRoot = folder.slice(prefix.length);
    if (
      conversationRoot.includes('/') ||
      !conversationRoot.endsWith(suffix) ||
      !conversationRoot.slice(0, -suffix.length).trim()
    ) {
      continue;
    }
    return folder;
  }
  return undefined;
}
