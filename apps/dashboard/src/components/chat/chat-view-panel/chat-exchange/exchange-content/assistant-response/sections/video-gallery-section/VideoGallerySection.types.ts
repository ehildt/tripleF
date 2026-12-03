import type { VideoGalleryItem } from '@/types/assistant-response-data.model';

export interface VideoGallerySectionProps {
  /** Optional section title used for visible and accessible labeling. */
  title?: string;
  /** Videos available in the list and carousel presentations. */
  items?: VideoGalleryItem[];
  /** Fixed column count; when set, overrides the responsive count layout. */
  columns?: number;
}
