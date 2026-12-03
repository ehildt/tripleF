import { describe, expect, it } from 'vitest';

import type { VideoGalleryItem } from '@/types/assistant-response-data.model';

import { serializePlaylistFile } from './serialize-playlist-file.helper';

const VIDEOS: VideoGalleryItem[] = [
  {
    videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    title: 'One',
    caption: 'Caption',
    duration: '3:32',
    channel: 'Channel',
    date: '2026-01-02',
    views: 123,
    thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    description: 'Description',
  },
  { videoUrl: 'https://cdn.example.com/two.mp4' },
];

describe('serializePlaylistFile', () => {
  it('writes the versioned format in queue order', () => {
    const serialized = serializePlaylistFile(VIDEOS);

    expect(JSON.parse(serialized)).toEqual({ version: 1, videos: VIDEOS });
    expect(serialized).toContain('\n  "videos": [');
  });

  it('decodes HTML entities in exported titles', () => {
    const title =
      'You Haven&#39;t Heard This Side of Japanese Dark Trap When Silence Feels Too Loud.';

    const [exported] = JSON.parse(
      serializePlaylistFile([
        { videoUrl: 'https://cdn.example.com/entity.mp4', title },
      ]),
    ).videos as VideoGalleryItem[];

    expect(exported.title).toBe(
      "You Haven't Heard This Side of Japanese Dark Trap When Silence Feels Too Loud.",
    );
  });

  it('exports Markdown titles as plain text while preserving emojis and the source', () => {
    const video: VideoGalleryItem = {
      videoUrl: 'https://cdn.example.com/markdown.mp4',
      title: '**Readable** [title](https://example.com) 🔴 ▶️',
    };

    const [exported] = JSON.parse(serializePlaylistFile([video]))
      .videos as VideoGalleryItem[];

    expect(exported.title).toBe('Readable title 🔴 ▶️');
    expect(video.title).toBe('**Readable** [title](https://example.com) 🔴 ▶️');
  });

  it('serializes an empty playlist', () => {
    expect(JSON.parse(serializePlaylistFile([]))).toEqual({
      version: 1,
      videos: [],
    });
  });
});
