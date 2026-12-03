import type { GalleryItem } from '@/types/assistant-response-data.model';

/** Hero video/image values and the owning surface's image interaction. */
export interface ArticleHeroMediaSectionProps {
  /** Optional hero video rendered instead of an image. */
  heroVideoUrl?: string;
  /** Optional caption overlaid on the hero video. */
  heroVideoCaption?: string;
  /** Optional hero video title and playlist label. */
  heroVideoTitle?: string;
  /** Explicit hero image URL, taking precedence over the first gallery image. */
  heroImageUrl?: string;
  /** Accessible alternative text for the explicit hero image. */
  heroImageAlt?: string;
  /** Caption used for the explicit or first gallery hero image. */
  heroCaption?: string;
  /** Gallery entries used to supply a fallback hero image and its metadata. */
  galleryItems?: GalleryItem[];
  /** Opens the owning surface's lightbox for the clicked hero image. */
  onImageClick?: (item: GalleryItem) => void;
}
