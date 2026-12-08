/** Attachment metadata needed to identify original user-image fingerprints. */
export interface UserFingerprintMetadataEntry {
  /** Variant label; absent and `original` entries represent user originals. */
  variant?: string;
  /** Content fingerprint assigned during attachment processing. */
  fingerprint?: string;
}
