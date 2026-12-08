import type { MediaResult } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { extractImageSearchItems } from './extract-image-search-items.helper.js';
import { extractVideoSearchItems } from './extract-video-search-items.helper.js';

/** Map provider media searches into bounded image/video candidates. */
export function mapMediaResult(toolResults: ToolEntry[]): MediaResult {
  return {
    images: extractImageSearchItems(toolResults)
      .filter(({ imageUrl }) => imageUrl.length <= 2048)
      .slice(0, 64)
      .map((image) => ({
        imageUrl: image.imageUrl,
        ...(image.title ? { title: image.title.slice(0, 512) } : {}),
        ...(image.width ? { width: image.width } : {}),
        ...(image.height ? { height: image.height } : {}),
        ...(image.source ? { source: image.source.slice(0, 2048) } : {}),
      })),
    videos: extractVideoSearchItems(toolResults)
      .filter(({ videoUrl }) => videoUrl.length <= 2048)
      .slice(0, 64)
      .map((video) => ({
        videoUrl: video.videoUrl,
        ...(video.title ? { title: video.title.slice(0, 512) } : {}),
        ...(video.duration ? { duration: video.duration.slice(0, 64) } : {}),
        ...(video.channel ? { channel: video.channel.slice(0, 512) } : {}),
        ...(video.date ? { publishedAt: video.date.slice(0, 128) } : {}),
        ...(video.views === undefined ? {} : { views: video.views }),
        ...(video.thumbnailUrl && video.thumbnailUrl.length <= 2048
          ? { thumbnailUrl: video.thumbnailUrl }
          : {}),
        ...(video.description
          ? { description: video.description.slice(0, 8000) }
          : {}),
      })),
  };
}
