import { isImageTaskTemplate } from '@triplef/agent/schemas';

import type { BuildMediaInstructionsParams } from './build-media-instructions.helper.types.js';
import { INTERNATIONAL_POOLS_LINE } from './final-messages.constant.js';

/** Build the response template's media selection and population instructions. */
export function buildMediaInstructions(
  params: BuildMediaInstructionsParams,
): string[] {
  const template = params.intent?.template;
  const { imageCount, videoCount, imageTargetCount, videoTargetCount } = params;

  if (template === 'imagelist') {
    return [
      `You have ${imageCount} image URL(s) in availableImages.`,
      INTERNATIONAL_POOLS_LINE,
      `Put every suitable image URL into galleryItems (at most ${imageTargetCount}). This template has NO hero image — every image lives in galleryItems.`,
      'Skip any imageUrl that already appeared in an earlier imagelist response in the conversation history ("Previously shown images") — never return images the user has already seen.',
      'You MUST use these exact URLs in the response JSON. Do not ignore them.',
      'Each galleryItems entry must be an object with imageUrl, imageAlt, title, and caption. imageAlt and title must be non-empty.',
      'Copy width, height, and source from the availableImages entries into each galleryItems entry.',
      'If media URLs are present, leaving galleryItems empty is a failure.',
      'RESOLUTION: all availableImages URLs are pre-verified — use them as provided, preferring the higher-resolution ones; do not omit a suitable URL for resolution.',
    ];
  }

  if (template === 'videolist') {
    return [
      `You have ${videoCount} video URL(s) in availableVideos.`,
      INTERNATIONAL_POOLS_LINE,
      `Put every suitable video URL into videoGalleryItems (at most ${videoTargetCount}), ordered like a playlist. This template has NO hero video — every video lives in videoGalleryItems.`,
      'Skip any videoUrl that already appeared in an earlier videolist response in the conversation history — never return videos the user has already seen.',
      'You MUST use these exact URLs in the response JSON. Do not ignore them.',
      'Each videoGalleryItems entry must be an object with videoUrl, title, and caption. title and caption must be non-empty.',
      'Copy duration, channel, date, views, thumbnailUrl, and description from the availableVideos entries into each videoGalleryItems entry.',
      'If media URLs are present, leaving videoGalleryItems empty is a failure.',
    ];
  }

  if (template === 'shoplist') {
    return [
      `You have ${imageCount} image URL(s) in availableImages.`,
      INTERNATIONAL_POOLS_LINE,
      'This template has NO hero media, NO galleries, and NO videos — images only appear as shopOffers[].imageUrl.',
      'Fill the shopOffers field from the shopOffers array in this context — every offer provides title, price, source, and link. Apply the link rules to each link (direct merchant URLs only, never Google links). Sort by ascending price.',
      "Attach the best matching product image from availableImages to each offer's imageUrl. The same product image may be reused across offers of the same product. Leave imageUrl empty when no image matches.",
      'If shopOffers is non-empty, leaving the shopOffers field empty is a failure.',
    ];
  }

  if (isImageTaskTemplate(template ?? '')) {
    return [
      `You have ${imageCount} image URL(s) in availableImages.`,
      'availableImages holds cloud reference candidates from imageSearch as DATA (title, source, dimensions) — their pixels are never attached to you. The uploaded user images travel as message attachments.',
      'Pick a candidate into galleryItems ONLY when its search-result data corroborates the subject you identified in the uploaded image(s) — name the textual signal behind every pick. Never include the uploaded user images; they are already visible to the user as attachments. A gallery without any cloud candidate is valid — never include one on weak or missing evidence.',
      'List every unpicked cloud candidate in discardedReferences with { "type": "image", imageUrl, title, reason } and a one-line reason; retrieved links that failed to corroborate may be listed with { "type": "link", url, title, reason }.',
      'Each galleryItems entry must be an object with imageUrl, imageAlt, title, and caption. imageAlt and title must be non-empty.',
      INTERNATIONAL_POOLS_LINE,
    ];
  }

  const productInstructions =
    template === 'product'
      ? [
          'Fill the shopOffers field from the shopOffers array in this context — every offer provides title, price, source, and link. Apply the link rules to each link (direct merchant URLs only, never Google links). Sort by ascending price.',
          'If shopOffers is non-empty, leaving the shopOffers field empty is a failure.',
        ]
      : [];
  const heroLine =
    template === 'product'
      ? 'Pick heroImageUrl from the best availableImages entry (the pool is ordered by relevance). This template has NO hero video — the banner is image-only, leave heroVideoUrl and heroVideoTitle empty.'
      : 'Pick heroImageUrl from the FIRST availableImages entry when no video is available; pick heroVideoUrl from the FIRST availableVideos entry. The pools are ordered by relevance.';

  return [
    `You have ${imageCount} image URL(s) in availableImages and ${videoCount} video URL(s) in availableVideos.`,
    `Target counts: use at most ${imageTargetCount} image(s) and ${videoTargetCount} video(s) in the final response.`,
    'You MUST use these exact URLs in the response JSON. Do not ignore them.',
    heroLine,
    'Take the next image URLs from availableImages for galleryItems (skip hero image URL). Do not exceed imageTargetCount.',
    'Take the next video URLs from availableVideos for videoGalleryItems. Do not exceed videoTargetCount.',
    'If fewer URLs are available than target, include all of them.',
    'Prefer video URLs discovered inside *WebSearch article results first, then youtubeVideoSearch results, then other *VideoSearch sources.',
    INTERNATIONAL_POOLS_LINE,
    'Each galleryItems entry must be an object with imageUrl, imageAlt, title, and caption.',
    'Each videoGalleryItems entry must be an object with videoUrl, title, and caption.',
    'If media URLs are present, leaving gallery or hero fields empty is a failure.',
    'IMPORTANT: videos and images are INDEPENDENT. Using videos does NOT reduce the number of images to return.',
    'Use articles for facts and sources. Never fabricate URLs — only use availableImages/availableVideos.',
    'RESOLUTION: all availableImages URLs are pre-verified — use them as provided, preferring the higher-resolution ones; do not omit a suitable URL for resolution.',
    ...productInstructions,
  ];
}
