import { createHash } from 'node:crypto';

/** Hash plain JSON with deterministic object-key ordering. */
export function createCanonicalJsonHash(value: unknown): string {
  const canonical = JSON.stringify(value, (_key, nested: unknown) => {
    if (typeof nested !== 'object' || nested === null || Array.isArray(nested))
      return nested;

    const record = nested as Record<string, unknown>;

    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, record[key]]),
    );
  });

  if (canonical === undefined)
    throw new Error('Canonical JSON value is not serializable');

  return createHash('sha256').update(canonical).digest('hex');
}
