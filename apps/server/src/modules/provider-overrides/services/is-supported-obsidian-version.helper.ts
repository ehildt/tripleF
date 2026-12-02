/** Compare numeric semantic-version components without adding a semver dependency. */
export function isSupportedObsidianVersion(
  actual: string | undefined,
  minimum: readonly [number, number, number],
): boolean {
  if (!actual) return false;
  const parts = actual
    .split(/[.-]/)
    .slice(0, 3)
    .map((part) => Number(part));
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part)))
    return false;
  for (let index = 0; index < 3; index += 1) {
    if (parts[index] > minimum[index]) return true;
    if (parts[index] < minimum[index]) return false;
  }
  return true;
}
