import { Injectable } from '@nestjs/common';
import { type ToolDependencies, withSummary } from '@triplef/agent/tools';
import type { Tool, ToolSet } from 'ai';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import { StockHistoryService } from '../../../stock-data/services/stock-history.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';

import { createEodhdFundamentals } from './tools/fundamentals.tool.js';
import { createEodhdHistory } from './tools/history.tool.js';
import { createEodhdIntraday } from './tools/intraday.tool.js';
import { createEodhdNews } from './tools/news.tool.js';
import { createEodhdQuote } from './tools/quote.tool.js';
import { createEodhdSearch } from './tools/search.tool.js';
import { createEodhdTechnical } from './tools/technical.tool.js';
import { FINANCE_DOMAIN_DEFINITION } from './finance.definition.js';
import { FinanceCapabilityService } from './finance-capability.service.js';

/** Constructs Finance tools admitted by configured and discovered EODHD endpoints. */
@Injectable()
export class FinanceToolProvider {
  constructor(
    private readonly providerOverrides: ProviderOverridesService,
    private readonly stockHistory: StockHistoryService,
    private readonly capability: FinanceCapabilityService,
  ) {}

  /** Build only Finance tools enabled by both configuration and cached account discovery. */
  createTools(): ToolSet {
    const config = this.providerOverrides.getConfig().eodhd;
    if (!config?.enabled || !config.apiKey) return {};

    const deps: ToolDependencies = {
      getLiveConfig: () => this.providerOverrides.getConfig(),
      getOrFetchHistory: (ticker, from, to) =>
        this.stockHistory.getHistory(ticker, from, to),
    };

    const factories: Record<string, () => Tool> = {
      eodhdSearch: () => createEodhdSearch(deps),
      eodhdQuote: () => createEodhdQuote(deps),
      eodhdHistory: () => createEodhdHistory(deps),
      eodhdTechnical: () => createEodhdTechnical(deps),
      eodhdIntraday: () => createEodhdIntraday(deps),
      eodhdNews: () => createEodhdNews(deps),
      eodhdFundamentals: () => createEodhdFundamentals(deps),
    };

    const tools: ToolSet = {};

    for (const name of this.capability.getEnabledToolNames()) {
      const factory = factories[name];
      if (factory) tools[name] = withSummary(factory());
    }

    return tools;
  }

  /** Derive availability from the same discovered Finance tool construction. */
  getAvailableToolNames(): ExecutableToolName[] {
    const tools = this.createTools();
    return FINANCE_DOMAIN_DEFINITION.tools.filter((name) =>
      Boolean(tools[name]),
    );
  }
}
