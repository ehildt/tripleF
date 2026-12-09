import type { ToolSet } from 'ai';

import { createAutonomousObsidianCreateScope } from './create-autonomous-obsidian-create-scope.helper.js';
import { createAutonomousObsidianUpdateScope } from './create-autonomous-obsidian-update-scope.helper.js';
import { guardAutonomousObsidianCreateTool } from './guard-autonomous-obsidian-create-tool.helper.js';
import type { GuardAutonomousObsidianToolsOptions } from './guard-autonomous-obsidian-tools.helper.types.js';
import { guardAutonomousObsidianUpdateTool } from './guard-autonomous-obsidian-update-tool.helper.js';

/** Enforce green-mode destination policy even if the model ignores its prompt. */
export function guardAutonomousObsidianTools(
  tools: ToolSet,
  options: GuardAutonomousObsidianToolsOptions,
): ToolSet {
  if (!options.autoSave) return tools;
  return guardAutonomousObsidianUpdateTool(
    guardAutonomousObsidianCreateTool(
      { ...tools },
      options,
      createAutonomousObsidianCreateScope(options),
    ),
    options,
    createAutonomousObsidianUpdateScope(options),
  );
}
