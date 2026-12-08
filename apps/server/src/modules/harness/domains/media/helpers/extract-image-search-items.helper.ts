import { isTrustedImageUrl } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import type { ExtractedImageItem } from './extract-media-from-tools.types.js';

/** Extract trusted, deduplicated image results while retaining display metadata. */
export function extractImageSearchItems(
  toolResults: ToolEntry[],
): ExtractedImageItem[] {
  const items: ExtractedImageItem[] = [];
  const seen = new Set<string>();

  for (const tr of toolResults) {
    if (!tr.toolName.endsWith('ImageSearch')) continue;

    const data = tr.result as
      | {
          results?: Array<{
            imageUrl?: string;
            title?: string;
            width?: number;
            height?: number;
            source?: string;
            domain?: string;
          }>;
        }
      | undefined;
    if (!data?.results) continue;

    for (const r of data.results) {
      const url = r.imageUrl;
      if (!url || !isTrustedImageUrl(url) || seen.has(url)) continue;
      seen.add(url);
      items.push({
        imageUrl: url,
        title: r.title,
        width: r.width,
        height: r.height,
        source: r.source || r.domain || undefined,
        // Bright Data returns no pixel dimensions; its Google-side size filter
        // supplies the acceptance signal instead.
        skipDimensionCheck: tr.toolName.startsWith('brightData'),
      });
    }
  }

  return items;
}
