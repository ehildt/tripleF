import { normalizeObsidianNotePath } from '@triplef/obsidian-api';
import type { ToolSet } from 'ai';

import { createInvalidObsidianDestination } from './create-invalid-obsidian-destination.helper.js';
import type { GuardAutonomousObsidianToolsOptions } from './guard-autonomous-obsidian-tools.helper.types.js';
import { isAutonomousObsidianDestinationAllowed } from './is-autonomous-obsidian-destination-allowed.helper.js';
import type { AutonomousObsidianDestinationScope } from './is-autonomous-obsidian-destination-allowed.helper.types.js';

/** Update-note input fields inspected by the autonomous destination guard. */
interface ObsidianUpdateInput {
  /** Vault-relative note path requested for update. */
  path: string;
}

/** Guard an autonomous update tool unless its destination was explicitly granted. */
export function guardAutonomousObsidianUpdateTool(
  tools: ToolSet,
  options: GuardAutonomousObsidianToolsOptions,
  scope: AutonomousObsidianDestinationScope,
): ToolSet {
  const update = tools.obsidianUpdateNote;
  const isExplicit = options.explicitToolNames.includes('obsidianUpdateNote');
  if (isExplicit || !update?.execute) return tools;
  const execute = update.execute;
  return {
    ...tools,
    obsidianUpdateNote: {
      ...update,
      execute: async (input: unknown, executionOptions) => {
        const values = input as ObsidianUpdateInput;
        const path = normalizeObsidianNotePath(values.path);
        if (!isAutonomousObsidianDestinationAllowed(path, scope))
          return createInvalidObsidianDestination(path);
        return execute(values, executionOptions);
      },
    },
  };
}
