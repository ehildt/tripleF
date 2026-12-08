import type {
  ExtractedImageItem,
  ExtractedVideoItem,
} from '../../../domains/media/helpers/extract-media-from-tools.types.js';

/** Effective storage resize dimensions used as the strict image floor. */
export interface MediaResizeFloor {
  /** Minimum acceptable image width, when configured. */
  maxWidth?: number;
  /** Minimum acceptable image height; null disables that axis. */
  maxHeight?: number | null;
}

/** Media candidates whose endpoints passed live validation and type routing. */
export interface VerifiedMediaResult {
  /** Verified image candidates, including rerouted video URLs serving images. */
  images: ExtractedImageItem[];
  /** Verified video candidates, including rerouted image URLs serving videos. */
  videos: ExtractedVideoItem[];
}
