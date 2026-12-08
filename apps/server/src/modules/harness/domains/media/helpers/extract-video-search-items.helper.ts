import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';
import { canonicalVideoId } from '../../../helpers/url-trust/canonical-video-id.helper.js';
import { categorizeUrl } from '../../../helpers/url-trust/categorize-url.helper.js';
import { isEmbeddableVideoUrl } from '../../../helpers/url-trust/is-embeddable-video-url.helper.js';

import type {
  ExtractedVideoItem,
  VideoBucket,
  VideoCandidate,
  VideoDedupState,
} from './extract-media-from-tools.types.js';
import { mapItemWithBucket } from './map-item-with-bucket.helper.js';

/** Video pool buckets in display priority: web, dedicated YouTube, other video search. */
const VIDEO_BUCKET_PRIORITY: Record<VideoBucket, number> = {
  web: 0,
  youtube: 1,
  video: 2,
};

/** Determine which video-pool bucket owns a tool result. */
function videoUrlBucket(toolName: string): VideoBucket | null {
  if (toolName === 'youtubeVideoSearch') return 'youtube';
  if (toolName.endsWith('VideoSearch')) return 'video';
  if (toolName.endsWith('WebSearch') || toolName.endsWith('NewsSearch'))
    return 'web';
  return null;
}

/** Extract trusted embeddable candidates from one tool result. */
function extractCandidates(
  tr: ToolEntry,
): Array<ExtractedVideoItem & { bucket: VideoBucket }> {
  const bucket = videoUrlBucket(tr.toolName);
  if (!bucket) return [];

  const data = tr.result as
    | {
        results?: Array<{
          videoUrl?: string;
          url?: string;
          link?: string;
          title?: string;
          duration?: string;
          channel?: string;
          date?: string;
          views?: number;
          thumbnailUrl?: string;
          snippet?: string;
          lang?: string;
        }>;
      }
    | undefined;
  if (!data?.results) return [];

  const items: ExtractedVideoItem[] = [];
  for (const r of data.results) {
    const rawUrl = r.videoUrl || r.url || r.link;
    if (!rawUrl) continue;
    const category = categorizeUrl(rawUrl);
    if (!category.trusted || category.kind !== 'video') continue;
    if (!isEmbeddableVideoUrl(rawUrl)) continue;
    items.push({
      videoUrl: rawUrl,
      title: r.title,
      duration: r.duration || undefined,
      channel: r.channel || undefined,
      date: r.date || undefined,
      views: typeof r.views === 'number' && r.views > 0 ? r.views : undefined,
      thumbnailUrl: r.thumbnailUrl || undefined,
      description: r.snippet || undefined,
      lang: r.lang || undefined,
    });
  }

  return items.map((item) => mapItemWithBucket(item, bucket));
}

/** Normalize titles for conservative fuzzy duplicate suppression. */
function normalizeVideoTitle(title?: string): string {
  if (!title) return '';
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Create mutable request-local deduplication state. */
function createVideoDedupState(): VideoDedupState {
  return {
    seenIds: new Set<string>(),
    seenUrls: new Set<string>(),
    seenTitles: new Set<string>(),
    webVideos: [],
    videoSearchItems: [],
  };
}

/** Check canonical ID, URL, then normalized title duplicates in priority order. */
function isDuplicateCandidate(
  candidate: VideoCandidate,
  state: VideoDedupState,
): boolean {
  const canonicalId = canonicalVideoId(candidate.videoUrl);
  const normalizedTitle = normalizeVideoTitle(candidate.title);

  if (canonicalId && state.seenIds.has(canonicalId)) return true;
  if (state.seenUrls.has(candidate.videoUrl)) return true;
  if (normalizedTitle && state.seenTitles.has(normalizedTitle)) return true;

  return false;
}

/** Register one accepted candidate and its deduplication keys. */
function registerCandidate(
  candidate: VideoCandidate,
  state: VideoDedupState,
): void {
  const canonicalId = canonicalVideoId(candidate.videoUrl);
  const normalizedTitle = normalizeVideoTitle(candidate.title);

  if (canonicalId) state.seenIds.add(canonicalId);
  state.seenUrls.add(candidate.videoUrl);
  if (normalizedTitle) state.seenTitles.add(normalizedTitle);

  const item: ExtractedVideoItem & { bucket?: VideoBucket } = { ...candidate };
  delete item.bucket;
  if (candidate.bucket === 'web') state.webVideos.push(item);
  else state.videoSearchItems.push(item);
}

/** Extract, prioritize, and deduplicate videos from web, YouTube, and video searches. */
export function extractVideoSearchItems(
  toolResults: ToolEntry[],
): ExtractedVideoItem[] {
  const state = createVideoDedupState();
  const candidates = toolResults
    .flatMap((tr) => extractCandidates(tr))
    .sort(
      (a, b) =>
        VIDEO_BUCKET_PRIORITY[a.bucket] - VIDEO_BUCKET_PRIORITY[b.bucket],
    );

  for (const candidate of candidates) {
    if (isDuplicateCandidate(candidate, state)) continue;
    registerCandidate(candidate, state);
  }

  return [...state.webVideos, ...state.videoSearchItems];
}
