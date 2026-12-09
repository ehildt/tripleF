import type { VisionProcessedMedia } from '@triplef/agent/schemas';

import type { MapVisionProcessedMediaParams } from './map-vision-processed-media.helper.types.js';

/** Map fresh processed metadata to serializable stored-media references. */
export function mapVisionProcessedMedia(
  params: MapVisionProcessedMediaParams,
): VisionProcessedMedia[] {
  const { ctx, entries, buildFileUrl } = params;
  return entries.map((entry) => {
    const url = buildFileUrl(
      ctx.sessionId,
      ctx.filters.conversationId,
      entry.hash,
    );

    const original = ctx.attachments.find(
      (attachment) =>
        attachment.name === entry.name &&
        (!attachment.variant || attachment.variant === 'original'),
    );

    const sourceRef = original
      ? buildFileUrl(ctx.sessionId, ctx.filters.conversationId, original.hash)
      : url;

    return {
      sourceRef,
      url,
      name: entry.name,
      hash: entry.hash,
      mimeType: entry.type,
      variant: entry.variant ?? 'original',
    };
  });
}
