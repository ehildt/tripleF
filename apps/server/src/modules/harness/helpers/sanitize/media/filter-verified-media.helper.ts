import type {
  ExtractedImageItem,
  ExtractedVideoItem,
} from '../../../domains/media/helpers/extract-media-from-tools.types.js';
import type { MediaUrlValidatorService } from '../../../services/media/media-url-validator.service.js';
import type { MediaValidationResult } from '../../../services/media/media-url-validator.service.js';

import type {
  MediaResizeFloor,
  VerifiedMediaResult,
} from './filter-verified-media.helper.types.js';

/**
 * Verify media URLs against live endpoints. Broken links are dropped; type
 * mismatches (image URL actually pointing to a video or vice versa) are
 * re-routed. Strict images must meet `resizeFloor` — the effective pproc
 * resize dimensions, i.e. the size the image will actually be stored and
 * shown at. Images flagged `skipDimensionCheck` (e.g. Bright Data, which we
 * trust the Google-side size filter for) are confirmed to be real reachable
 * images but are not held to the floor.
 */
export async function filterVerifiedMedia(
  mediaUrlValidator: MediaUrlValidatorService,
  rawImages: ExtractedImageItem[],
  rawVideos: ExtractedVideoItem[],
  resizeFloor: MediaResizeFloor,
): Promise<VerifiedMediaResult> {
  const strictImages = rawImages.filter((item) => !item.skipDimensionCheck);
  const skipDimImages = rawImages.filter((item) => item.skipDimensionCheck);
  const videoUrls = rawVideos.map((item) => item.videoUrl);

  const [strictImageResults, skipDimImageResults, videoResults] =
    await Promise.all([
      mediaUrlValidator.validateUrls(
        strictImages.map((item) => item.imageUrl),
        {
          enabled: true,
          timeoutMs: 5000,
          maxRedirects: 3,
          concurrency: 5,
          checkImageDimensions: true,
          minWidth: resizeFloor.maxWidth,
          minHeight: resizeFloor.maxHeight ?? undefined,
          maxProbeBytes: 256 * 1024,
        },
      ),
      mediaUrlValidator.validateUrls(
        skipDimImages.map((item) => item.imageUrl),
        {
          enabled: true,
          timeoutMs: 5000,
          maxRedirects: 3,
          concurrency: 5,
          checkImageDimensions: false,
        },
      ),
      mediaUrlValidator.validateUrls(videoUrls, {
        enabled: true,
        timeoutMs: 3000,
        maxRedirects: 3,
        concurrency: 5,
      }),
    ]);

  const imageResultByUrl = new Map<string, MediaValidationResult>();
  for (const result of [...strictImageResults, ...skipDimImageResults]) {
    imageResultByUrl.set(result.url, result);
  }

  const images: ExtractedImageItem[] = [];
  const videos: ExtractedVideoItem[] = [];

  for (const item of rawImages) {
    const result = imageResultByUrl.get(item.imageUrl);
    if (
      !result ||
      result.kind === 'broken' ||
      result.kind === 'unknown' ||
      result.kind === 'html'
    )
      continue;

    if (result.kind === 'video')
      videos.push({ videoUrl: item.imageUrl, title: item.title });
    else images.push(item);
  }

  for (let i = 0; i < rawVideos.length; i++) {
    const item = rawVideos[i];
    const result = videoResults[i];
    if (
      !result ||
      result.kind === 'broken' ||
      result.kind === 'unknown' ||
      result.kind === 'html'
    )
      continue;

    if (result.kind === 'image')
      images.push({ imageUrl: item.videoUrl, title: item.title });
    else videos.push(item);
  }

  return { images, videos };
}
