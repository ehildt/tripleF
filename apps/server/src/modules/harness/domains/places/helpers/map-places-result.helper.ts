import type { PlacesResult } from '@triplef/agent/schemas';
import { isAbsoluteHttpUrl } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { extractPlaces } from './extract-places.helper.js';
import { extractReviews } from './extract-reviews.helper.js';

/** Map local-search results into bounded places and business reviews. */
export function mapPlacesResult(toolResults: ToolEntry[]): PlacesResult {
  return {
    places: extractPlaces(toolResults)
      .filter(({ title, address }) => Boolean(title && address))
      .slice(0, 64)
      .map((place) => ({
        name: place.title.slice(0, 512),
        address: place.address.slice(0, 1024),
        ...(place.phoneNumber
          ? { phoneNumber: place.phoneNumber.slice(0, 128) }
          : {}),
        ...(place.rating === undefined ? {} : { rating: place.rating }),
        ...(place.ratingCount === undefined
          ? {}
          : { ratingCount: place.ratingCount }),
        ...(place.type ? { category: place.type.slice(0, 256) } : {}),
        ...(place.website &&
        place.website.length <= 2048 &&
        isAbsoluteHttpUrl(place.website)
          ? { website: place.website }
          : {}),
      })),
    reviews: extractReviews(toolResults)
      .filter(({ author, snippet }) => Boolean(author && snippet))
      .slice(0, 64)
      .map((review) => ({
        author: review.author.slice(0, 256),
        text: review.snippet.slice(0, 8000),
        ...(review.rating === undefined ? {} : { rating: review.rating }),
        ...(review.date ? { publishedAt: review.date.slice(0, 128) } : {}),
        ...(review.place ? { place: review.place.slice(0, 512) } : {}),
      })),
  };
}
