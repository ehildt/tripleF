/** Checks JSON's scalar values plus undefined fields omitted during serialization. */
export function isJsonLeafValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value === 'string' || typeof value === 'boolean';
}
