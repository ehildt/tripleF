import { Injectable } from '@nestjs/common';
import type {
  EncyclopediaSearchResult,
  EncyclopediaSourceDocument,
} from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import { limitText } from '@triplef/helpers/limit-text';

import { MemoryEncyclopediaService } from '../../../memory-client/services/memory-encyclopedia.service.js';
import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import {
  deriveBudgetChars,
  deriveReferenceDocChars,
} from '../../configs/source-budget-config.adapter.js';
import { SourceBudgetConfigService } from '../../configs/source-budget-config.service.js';
import { extractShopOffers } from '../../domains/commerce/helpers/extract-shop-offers.helper.js';
import type {
  ExtractedImageItem,
  ExtractedVideoItem,
} from '../../domains/media/helpers/extract-media-from-tools.types.js';
import { extractPlaces } from '../../domains/places/helpers/extract-places.helper.js';
import { extractReviews } from '../../domains/places/helpers/extract-reviews.helper.js';
import { extractArticles } from '../../domains/research/helpers/extract-articles-from-tools.helper.js';
import { extractReferences } from '../../domains/research/helpers/extract-references.helper.js';
import { partitionByLanguage } from '../../helpers/language/partition-by-language.helper.js';
import { tagLanguage } from '../../helpers/language/tag-language.helper.js';
import { applySourcePolicy } from '../../helpers/sanitize/sources/apply-source-policy.helper.js';
import { mapArticleToSearchResult } from '../../helpers/sanitize/sources/map-article-to-search-result.helper.js';
import type { HarnessContext } from '../context/harness-context.types.js';

import {
  INTERNATIONAL_ARTICLE_LIMIT,
  INTERNATIONAL_VIDEO_LIMIT,
} from './source-context.constant.js';
import type { SourceContextResult } from './source-context.service.types.js';

/** Current-turn references and recalled passages selected for the response. */
interface ReferenceSelectionContext {
  /** Normalized full references or the selector's budget-filled chunks. */
  references: SourceContextResult['references'];
  /** Selection accounting when the encyclopedia completed successfully. */
  referencesSelection?: SourceContextResult['referencesSelection'];
  /** Previously indexed passages recalled for the same query. */
  encyclopediaPassages?: SourceContextResult['encyclopediaPassages'];
}

/** Applies source policy and builds current-turn citation and language context. */
@Injectable()
export class SourceContextService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly memoryEncyclopedia: MemoryEncyclopediaService,
    private readonly providerOverrides: ProviderOverridesService,
    private readonly sourceBudget: SourceBudgetConfigService,
  ) {}

  /** Build source-policy-approved media, references, and supplemental tool context. */
  async buildContext(
    ctx: HarnessContext,
    toolResults: ToolResult[],
    images: ExtractedImageItem[],
    videos: ExtractedVideoItem[],
  ): Promise<SourceContextResult> {
    const sources = this.providerOverrides.getConfig().sources;
    const articles = applySourcePolicy(extractArticles(toolResults), sources);
    const searchResults = articles
      .map(mapArticleToSearchResult)
      .filter((result) => result.url && result.snippet.trim().length > 0);
    const referenceContext = await this.selectReferences(
      ctx,
      applySourcePolicy(
        extractReferences(toolResults) as Array<Record<string, unknown>>,
        sources,
      ),
      searchResults,
    );
    const sourceImages = applySourcePolicy(images, sources);
    const sourceVideos = applySourcePolicy(videos, sources);
    const shopOffers = extractShopOffers(toolResults);
    const reviews = extractReviews(toolResults);
    const places = extractPlaces(toolResults);

    this.logger.info(SourceContextService.name, {
      msg: 'Shop data extracted',
      requestId: ctx.requestId,
      step: 'sanitize',
      shopOfferCount: shopOffers.length,
      reviewCount: reviews.length,
      placeCount: places.length,
    });

    // Foreign-language results leave the primary pools unless the request
    // explicitly targets their language. Undetermined items remain primary.
    const userLanguage = ctx.outputs.intent?.language ?? undefined;
    const contentLanguages = (ctx.outputs.intent?.contentLanguages ?? []).map(
      (code) => code.toLowerCase(),
    );
    await Promise.all([
      tagLanguage(
        articles,
        (article) => `${article.title ?? ''} ${article.snippet ?? ''}`,
      ),
      tagLanguage(
        sourceVideos,
        (video) => `${video.title ?? ''} ${video.description ?? ''}`,
      ),
    ]);
    const articlePool = partitionByLanguage(
      articles,
      userLanguage,
      contentLanguages,
    );
    const videoPool = partitionByLanguage(
      sourceVideos,
      userLanguage,
      contentLanguages,
    );
    const internationalArticles = articlePool.international.slice(
      0,
      INTERNATIONAL_ARTICLE_LIMIT,
    );
    const internationalVideos = videoPool.international.slice(
      0,
      INTERNATIONAL_VIDEO_LIMIT,
    );

    if (internationalArticles.length || internationalVideos.length) {
      this.logger.info(SourceContextService.name, {
        msg: 'Language partition applied',
        requestId: ctx.requestId,
        step: 'sanitize',
        userLang: userLanguage,
        contentLanguages,
        internationalArticleCount: internationalArticles.length,
        internationalVideoCount: internationalVideos.length,
      });
    }

    return {
      images: sourceImages,
      videos: videoPool.main,
      articles: articlePool.main,
      references: referenceContext.references,
      referencesSelection: referenceContext.referencesSelection,
      encyclopediaPassages: referenceContext.encyclopediaPassages,
      shopOffers,
      reviews,
      places,
      internationalArticles,
      internationalVideos,
    };
  }

  /**
   * Normalize and budget-cap references, then ask the encyclopedia selector
   * for relevant passages. Selection failures fall back to full normalized
   * references because memory is a background concern.
   */
  private async selectReferences(
    ctx: HarnessContext,
    references: SourceContextResult['references'],
    searchResults: EncyclopediaSearchResult[],
  ): Promise<ReferenceSelectionContext> {
    const contextWindowTokens = ctx.request.options?.num_ctx;
    const sourceBudgetConfig = this.sourceBudget.config;
    const referenceDocumentChars = deriveReferenceDocChars(
      contextWindowTokens,
      sourceBudgetConfig,
    );

    const documents: EncyclopediaSourceDocument[] = [];
    const normalized: SourceContextResult['references'] = [];
    for (const reference of references) {
      const content = reference.content ?? reference.text ?? reference.snippet;
      if (typeof content !== 'string' || !content.trim()) {
        normalized.push(reference);
        continue;
      }
      const capped = limitText(content, referenceDocumentChars);
      documents.push({
        url: typeof reference.url === 'string' ? reference.url : undefined,
        title:
          typeof reference.title === 'string' ? reference.title : undefined,
        content: capped,
      });
      normalized.push({ ...reference, content: capped });
    }

    const query =
      ctx.outputs.intent?.contextSummary?.trim() ||
      ctx.lastUserPrompt?.trim() ||
      '';
    if (!query) return { references: normalized };
    if (documents.length === 0 && searchResults.length === 0) {
      return { references: normalized };
    }

    const selection = await this.memoryEncyclopedia.selectContext({
      query,
      documents,
      searchResults,
      budgetChars: deriveBudgetChars(contextWindowTokens, sourceBudgetConfig),
      partitionScope: ctx.memoryPartition ?? ctx.sessionId ?? 'global',
      model: ctx.model,
    });
    if (!selection) {
      this.logger.warn(SourceContextService.name, {
        msg: 'Reference selection unavailable — falling back to full references',
        requestId: ctx.requestId,
        step: 'sanitize',
      });
      return { references: normalized };
    }

    this.logger.info(SourceContextService.name, {
      msg: 'Reference selection applied',
      requestId: ctx.requestId,
      step: 'sanitize',
      consideredChunks: selection.consideredChunks,
      selectedChunks: selection.selectedChunks,
    });
    return {
      references: selection.chunks.map(({ url, title, content }) => ({
        url,
        title,
        content,
      })),
      referencesSelection: {
        considered: selection.consideredChunks,
        selected: selection.selectedChunks,
      },
      encyclopediaPassages: selection.pastChunks?.map(
        ({ url, title, content, sourceType }) => ({
          url,
          title,
          content,
          sourceType,
        }),
      ),
    };
  }
}
