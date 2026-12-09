import type { GalleryItem } from '../../../../helpers/media/build-gallery-items.helper.types.js';

/** Gallery pools used by response generation and post-generation policy. */
export type ResponseGallery = {
  /** Bounded local and cloud items available to response data guards. */
  limitedItems: GalleryItem[];
  /** Items offered to the model and eligible for response rendering. */
  responseItems: GalleryItem[];
};
