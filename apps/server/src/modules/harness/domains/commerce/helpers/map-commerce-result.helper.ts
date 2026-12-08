import type { CommerceResult } from '@triplef/agent/schemas';
import { isAbsoluteHttpUrl } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { extractShopOffers } from './extract-shop-offers.helper.js';

/** Map provider shopping offers into the bounded Commerce contract. */
export function mapCommerceResult(toolResults: ToolEntry[]): CommerceResult {
  return {
    offers: extractShopOffers(toolResults)
      .filter(
        ({ title, price, source, link }) =>
          Boolean(title && price && source) &&
          link.length <= 2048 &&
          isAbsoluteHttpUrl(link),
      )
      .slice(0, 64)
      .map((offer) => ({
        title: offer.title.slice(0, 512),
        price: offer.price.slice(0, 128),
        seller: offer.source.slice(0, 256),
        url: offer.link,
        ...(offer.delivery ? { delivery: offer.delivery.slice(0, 512) } : {}),
        ...(offer.rating === undefined ? {} : { rating: offer.rating }),
        ...(offer.ratingCount === undefined
          ? {}
          : { ratingCount: offer.ratingCount }),
      })),
  };
}
