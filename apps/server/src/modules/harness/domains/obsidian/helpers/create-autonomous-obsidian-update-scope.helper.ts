import { normalizeObsidianNotePath } from '@triplef/obsidian-api';

import { createAutonomousObsidianCreateScope } from './create-autonomous-obsidian-create-scope.helper.js';
import type { GuardAutonomousObsidianToolsOptions } from './guard-autonomous-obsidian-tools.helper.types.js';
import type { AutonomousObsidianDestinationScope } from './is-autonomous-obsidian-destination-allowed.helper.types.js';

/** Normalize the create scope plus the working-note exception for updates. */
export function createAutonomousObsidianUpdateScope(
  options: GuardAutonomousObsidianToolsOptions,
): AutonomousObsidianDestinationScope {
  return {
    ...createAutonomousObsidianCreateScope(options),
    ...(options.workingNotePath
      ? {
          workingNotePath: normalizeObsidianNotePath(options.workingNotePath),
        }
      : {}),
  };
}
