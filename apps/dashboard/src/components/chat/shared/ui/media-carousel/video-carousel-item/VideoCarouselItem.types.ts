import type { VideoGalleryItem } from '@/types/assistant-response-data.model';

export interface VideoCarouselItemProps {
  /** Video facts rendered by this slide and shared with playback/playlist actions. */
  item: VideoGalleryItem;
  /** Whether this is the centered slide that may dock and engage playback. */
  active?: boolean;
}
