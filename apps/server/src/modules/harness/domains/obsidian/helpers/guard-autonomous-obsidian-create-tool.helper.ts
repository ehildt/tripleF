import { normalizeObsidianFolder } from '@triplef/obsidian-api';
import type { ToolSet } from 'ai';

import { createInvalidObsidianDestination } from './create-invalid-obsidian-destination.helper.js';
import type { GuardAutonomousObsidianToolsOptions } from './guard-autonomous-obsidian-tools.helper.types.js';
import { isAutonomousObsidianDestinationAllowed } from './is-autonomous-obsidian-destination-allowed.helper.js';
import type { AutonomousObsidianDestinationScope } from './is-autonomous-obsidian-destination-allowed.helper.types.js';

/** Create-note input fields inspected by the autonomous destination guard. */
interface ObsidianCreateInput {
  /** Requested destination folder; defaults to the configured root. */
  folder?: string;
}

/** Guard an autonomous create tool unless its destination was explicitly granted. */
export function guardAutonomousObsidianCreateTool(
  tools: ToolSet,
  options: GuardAutonomousObsidianToolsOptions,
  scope: AutonomousObsidianDestinationScope,
): ToolSet {
  const create = tools.obsidianCreateNote;
  const isExplicit = options.explicitToolNames.includes('obsidianCreateNote');
  if (isExplicit || !create?.execute) return tools;
  const execute = create.execute;
  return {
    ...tools,
    obsidianCreateNote: {
      ...create,
      execute: async (input: unknown, executionOptions) => {
        const values = input as ObsidianCreateInput;
        const folder = normalizeObsidianFolder(
          values.folder ?? options.defaultFolder,
        );
        if (!isAutonomousObsidianDestinationAllowed(folder, scope))
          return createInvalidObsidianDestination(folder);
        return execute(values, executionOptions);
      },
    },
  };
}
