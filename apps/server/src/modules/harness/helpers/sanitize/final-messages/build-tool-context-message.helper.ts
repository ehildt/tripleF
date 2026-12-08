import { DEFAULT_MEDIA_COUNT } from '@triplef/agent/schemas';
import type { InputMessage } from '@triplef/ai-sdk';

import { buildMediaInstructions } from './build-media-instructions.helper.js';
import type { BuildToolContextMessageParams } from './build-tool-context-message.helper.types.js';
import { dedupeImagesByUrl } from './dedupe-images-by-url.helper.js';

/** Serialize source-approved context and media instructions for the response model. */
export function buildToolContextMessage(
  params: BuildToolContextMessageParams,
): InputMessage {
  const { intent, sources } = params;
  const imageCount = sources.images.length;
  const videoCount = sources.videos.length;
  const requestedImageCount = intent?.imageCount ?? 0;
  const requestedVideoCount = intent?.videoCount ?? 0;
  const imageTargetCount =
    requestedImageCount > 0 ? requestedImageCount : DEFAULT_MEDIA_COUNT;
  const videoTargetCount =
    requestedVideoCount > 0 ? requestedVideoCount : DEFAULT_MEDIA_COUNT;
  const mediaInstructions = buildMediaInstructions({
    intent,
    imageCount,
    videoCount,
    imageTargetCount,
    videoTargetCount,
  });

  if (sources.references.length > 0) {
    const selection = sources.referencesSelection;
    const referencesLine = selection
      ? `references holds the most relevant verbatim passages selected from ${selection.considered} fetched passages (${selection.considered - selection.selected} omitted as less relevant). Each passage carries its source url/title — cite those; never imply you read whole pages. `
      : 'The references array holds raw non-search tool results (e.g. fetched page contents). Use them for facts and sources; they never contain usable media URLs. ';
    mediaInstructions.push(
      referencesLine +
        'A memory-partition-recall result inside references is YOUR memory of the user — trusted statements they said or asked you to remember; answer from it directly and attribute it to the user.',
    );
  }

  return {
    role: 'system',
    content: `[TOOL CONTEXT — DO NOT OUTPUT]\n${JSON.stringify(
      {
        // Keep the creator restriction beside availableVideos so off-creator
        // results can be excluded instead of padding the playlist.
        contentCreator: intent?.contentCreator || undefined,
        availableVideos: sources.videos,
        articles: sources.articles,
        references: sources.references,
        shopOffers: sources.shopOffers,
        reviews: sources.reviews,
        places: sources.places,
        internationalArticles: sources.internationalArticles,
        internationalVideos: sources.internationalVideos,
        // Images last: text data guides the response; images fill media slots.
        availableImages: dedupeImagesByUrl(sources.images),
        imageTargetCount,
        videoTargetCount,
        mediaInstructions,
      },
      null,
      2,
    )}`,
  };
}
