import { Injectable } from '@nestjs/common';
import type { ToolResult } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import type { ToolSet } from 'ai';

import { wrapToolsWithExecutionEvents } from '../../helpers/execute/wrap-tools-with-execution-events.helper.js';
import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';
import { ToolSelectionService } from '../../services/tools/tool-selection.service.js';

import { collectAutoFetchUrls } from './helpers/collect-auto-fetch-urls.helper.js';
import {
  AUTO_FETCH_CONCURRENCY,
  AUTO_FETCH_MAX_URLS,
} from './search-result-auto-fetch.constant.js';
import type { FetchSearchResultPagesParams } from './search-result-auto-fetch.service.types.js';

/** One completed or failed webFetch invocation. */
interface FetchUrlOutcome {
  /** Source URL used for the invocation and failure log. */
  url: string;
  /** Successful tool result retained for sanitize. */
  result?: unknown;
  /** Normalized execution failure, logged without failing the batch. */
  error?: Error;
}

/** Fetches a bounded set of search-result pages when no fetch tool was selected. */
@Injectable()
export class SearchResultAutoFetchService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly toolSelectionService: ToolSelectionService,
  ) {}

  /** Fetch eligible pages in bounded parallel batches with warn-and-continue errors. */
  async fetchSearchResultPages(
    params: FetchSearchResultPagesParams,
  ): Promise<ToolResult[]> {
    const urls = collectAutoFetchUrls(
      params.intent.tools,
      params.toolResults,
      AUTO_FETCH_MAX_URLS,
    );
    if (urls.length === 0) return [];

    const fetched = await this.fetchPages(params.ctx, urls, params.onToolEvent);
    this.logger.info(SearchResultAutoFetchService.name, {
      msg: 'Auto-fetched search result pages',
      requestId: params.ctx.requestId,
      step: 'execute',
      urls,
    });
    return fetched;
  }

  private async fetchPages(
    ctx: HarnessContext,
    urls: string[],
    onToolEvent?: ToolExecutionEventHandler,
  ): Promise<ToolResult[]> {
    const execute = wrapToolsWithExecutionEvents(
      this.toolSelectionService.selectToolsByName(['webFetch']),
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
    ctx: HarnessContext,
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
