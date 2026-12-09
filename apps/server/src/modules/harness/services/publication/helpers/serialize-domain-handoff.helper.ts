import { HARNESS_HANDOFF_MAX_BYTES } from '../publication.constant.js';

/** Serialize validated domain output as bounded ordinary JSON. */
export function serializeDomainHandoff(output: unknown): string {
  const serialized = JSON.stringify(output);

  if (serialized === undefined)
    throw new Error('Harness domain handoff must be JSON serializable');

  const bytes = Buffer.byteLength(serialized, 'utf8');

  if (bytes > HARNESS_HANDOFF_MAX_BYTES)
    throw new Error(
      `Harness domain handoff exceeds ${HARNESS_HANDOFF_MAX_BYTES} bytes`,
    );

  return serialized;
}
