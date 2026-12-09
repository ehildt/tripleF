import type { AutonomousObsidianDestinationScope } from './is-autonomous-obsidian-destination-allowed.helper.types.js';

/** Check one normalized path against the autonomous Obsidian destination scope. */
export function isAutonomousObsidianDestinationAllowed(
  path: string,
  scope: AutonomousObsidianDestinationScope,
): boolean {
  if (
    !scope.rootFolder ||
    path === scope.rootFolder ||
    path.startsWith(`${scope.rootFolder}/`)
  )
    return true;

  if (
    scope.conversationFolder !== undefined &&
    (path === scope.conversationFolder ||
      path.startsWith(`${scope.conversationFolder}/`))
  )
    return true;

  return scope.workingNotePath === path;
}
