import { normalizeObsidianFolder } from '@triplef/obsidian-api';

import type { GuardAutonomousObsidianToolsOptions } from './guard-autonomous-obsidian-tools.helper.types.js';
import type { AutonomousObsidianDestinationScope } from './is-autonomous-obsidian-destination-allowed.helper.types.js';

/** Normalize the destination scope available to autonomous create operations. */
export function createAutonomousObsidianCreateScope(
  options: GuardAutonomousObsidianToolsOptions,
): AutonomousObsidianDestinationScope {
  return {
    rootFolder: normalizeObsidianFolder(options.defaultFolder),
    ...(options.conversationFolder
      ? {
          conversationFolder: normalizeObsidianFolder(
            options.conversationFolder,
          ),
        }
      : {}),
  };
}
