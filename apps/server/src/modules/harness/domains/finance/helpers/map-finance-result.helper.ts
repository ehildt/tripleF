import type { FinanceResult } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { mapFinanceArticles } from './map-finance-articles.helper.js';
import { mapFinanceCharts } from './map-finance-charts.helper.js';
import { mapFinanceInstruments } from './map-finance-instruments.helper.js';
import { mapFinanceQuotes } from './map-finance-quotes.helper.js';
import type { FinanceChartInput } from './map-finance-result.helper.types.js';

/** Compose the bounded Finance result from focused provider-neutral mappers. */
export function mapFinanceResult(
  toolResults: ToolEntry[],
  charts: readonly FinanceChartInput[],
): FinanceResult {
  return {
    instruments: mapFinanceInstruments(toolResults),
    quotes: mapFinanceQuotes(toolResults),
    articles: mapFinanceArticles(toolResults),
    charts: mapFinanceCharts(charts),
  };
}
