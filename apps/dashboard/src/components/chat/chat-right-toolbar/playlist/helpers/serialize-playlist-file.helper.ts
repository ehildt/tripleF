import type { VideoGalleryItem } from '@/types/assistant-response-data.model';

import { PLAYLIST_FILE_VERSION } from '../playlist-file.constant';
import { toReadablePlaylistTitle } from './to-readable-playlist-title.helper';

/** Serialize the versioned JSON format with readable plain-text titles. */
export function serializePlaylistFile(
  videos: readonly VideoGalleryItem[],
): string {
  const exportedVideos = videos.map((video) =>
    video.title === undefined
      ? video
      : {
          ...video,
          title: toReadablePlaylistTitle(video.title),
        },
  );
  return JSON.stringify(
    { version: PLAYLIST_FILE_VERSION, videos: exportedVideos },
    null,
    2,
  );
}
