import { isJsonLeafValue } from './is-json-leaf-value.helper.js';

/**
 * Checks that a queue value can be represented as ordinary JSON data.
 * Undefined object fields retain JSON's existing omission behavior. Class
 * instances, cycles, functions, symbols, bigint, and non-finite numbers fail.
 */
export function isSerializableJsonValue(value: unknown): boolean {
  const pending: unknown[] = [value];
  const seen = new Set<object>();

  while (pending.length > 0) {
    const current = pending.pop();
    if (isJsonLeafValue(current)) continue;
    if (current === null || typeof current !== 'object') return false;
    if (seen.has(current)) return false;
    seen.add(current);

    if (Array.isArray(current)) {
      pending.push(...current);
      continue;
    }

    const prototype = Object.getPrototypeOf(current);
    if (prototype !== Object.prototype && prototype !== null) return false;
    pending.push(...Object.values(current));
  }

  return true;
}
