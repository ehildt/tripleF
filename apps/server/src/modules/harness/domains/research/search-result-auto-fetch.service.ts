import { Injectable } from '@nestjs/common';
import type { ToolResult } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import type { ToolSet } from 'ai';

import { wrapToolsWithExecutionEvents } from '../../helpers/execute/wrap-tools-with-execution-events.helper.js';
import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import { collectAutoFetchUrls } from './helpers/collect-auto-fetch-urls.helper.js';
import { ResearchToolProvider } from './research-tool.provider.js';
import {
  AUTO_FETCH_CONCURRENCY,
  AUTO_FETCH_MAX_URLS,
} from './search-result-auto-fetch.constant.js';
import type {
  FetchSearchResultPagesParams,
  FetchUrlOutcome,
} from './search-result-auto-fetch.service.types.js';

/** Fetches a bounded set of search-result pages when no fetch tool was selected. */
@Injectable()
export class SearchResultAutoFetchService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly toolProvider: ResearchToolProvider,
  ) {}

  /** Fetch eligible pages in bounded parallel batches with warn-and-continue errors. */
  async fetchSearchResultPages(
    params: FetchSearchResultPagesParams,
  ): Promise<ToolResult[]> {
    const urls = collectAutoFetchUrls(
      params.executedTools,
      params.toolResults,
      AUTO_FETCH_MAX_URLS,
    );

    if (urls.length === 0) return [];

    const fetched = await this.fetchPages(params.ctx, urls, params.onToolEvent);
    this.logger.info(SearchResultAutoFetchService.name, {
      msg: 'Auto-fetched search result pages',
      requestId: params.ctx.requestId,
      unitId: params.ctx.unitId,
      domain: params.ctx.domain,
      step: 'execute',
      urls,
    });

    return fetched;
  }

  private async fetchPages(
    ctx: DomainUnitContext,
    urls: string[],
    onToolEvent?: ToolExecutionEventHandler,
  ): Promise<ToolResult[]> {
    const execute = wrapToolsWithExecutionEvents(
      this.toolProvider.createTools(ctx),
      onToolEvent,
    ).webFetch?.execute;

    if (!execute) return [];

    const results: ToolResult[] = [];

    for (let index = 0; index < urls.length; index += AUTO_FETCH_CONCURRENCY) {
      const batch = urls.slice(index, index + AUTO_FETCH_CONCURRENCY);
      const outcomes = await Promise.all(
        batch.map((url) => this.fetchUrlOutcome(ctx, url, execute)),
      );

      for (const outcome of outcomes) {
        if (outcome.error) {
          this.logger.warn(SearchResultAutoFetchService.name, {
            msg: 'Auto-fetch failed',
            requestId: ctx.requestId,
            unitId: ctx.unitId,
            domain: ctx.domain,
            step: 'execute',
            url: outcome.url,
            err: outcome.error,
          });
        } else {
          results.push({ toolName: 'webFetch', result: outcome.result });
        }
      }
    }
    return results;
  }

  private async fetchUrlOutcome(
    ctx: DomainUnitContext,
    url: string,
    execute: NonNullable<ToolSet[string]['execute']>,
  ): Promise<FetchUrlOutcome> {
    try {
      const result = await execute(
        { url },
        {
          toolCallId: `auto-fetch-${ctx.requestId}-${url}`,
          messages: [],
          abortSignal: ctx.abortSignal,
          context: undefined,
        },
      );
      return { url, result };
    } catch (error) {
      return {
        url,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }
}
