import type { VideoGalleryItem } from '@/types/assistant-response-data.model';

export interface VideoGalleryItemProps {
  /** Video facts rendered by this card and shared with playback/playlist actions. */
  item: VideoGalleryItem;
}
