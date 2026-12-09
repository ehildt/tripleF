/** Image-search fields consumed by Media's bounded execution summary. */
export interface MediaImageSearchItem {
  /** Verified candidate image URL. */
  imageUrl?: string;
  /** Candidate title supplied by the provider. */
  title?: string;
  /** Source domain or publisher. */
  source?: string;
}
