/** Remove null/empty optional Vision input placeholders before contract validation. */
export function normalizeVisionUnitInputs(
  parsed: Record<string, unknown>,
): void {
  if (!Array.isArray(parsed.executionPlan)) return;
  for (const unit of parsed.executionPlan) {
    if (!unit || typeof unit !== 'object' || !('domain' in unit)) continue;
    if (unit.domain !== 'vision' || !('input' in unit)) continue;
    const input = unit.input;

    if (
      input === null ||
      (typeof input === 'object' &&
        input !== null &&
        !Array.isArray(input) &&
        Object.keys(input).length === 0)
    )
      delete unit.input;
  }
}
