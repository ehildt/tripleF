/** An image URL found in tool results, plus whether it must skip the dimension gate. */
export interface ImageUrlEntry {
  /** Trimmed image candidate URL. */
  url: string;
  /** Whether provider-side size filtering replaces server dimension checks. */
  skipDimensionCheck: boolean;
}
