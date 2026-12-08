import type { UserFingerprintMetadataEntry } from './build-user-fingerprints.helper.types.js';

/**
 * Collect the content fingerprints of the user's original (non-variant)
 * attachments, so ingested cloud images are not deduped against them.
 */
export function buildUserFingerprints(
  processedMeta: UserFingerprintMetadataEntry[],
): string[] {
  const fingerprints: string[] = [];
  for (const entry of processedMeta) {
    if (entry.variant && entry.variant !== 'original') continue;
    if (entry.fingerprint) fingerprints.push(entry.fingerprint);
  }
  return fingerprints;
}
