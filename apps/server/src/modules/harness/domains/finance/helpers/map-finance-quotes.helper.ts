import type { FinanceResult } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { readFinanceToolResults } from './read-finance-tool-results.helper.js';

/** Map normalized EODHD quote rows to bounded Finance quotes. */
export function mapFinanceQuotes(
  toolResults: ToolEntry[],
): FinanceResult['quotes'] {
  const quotes: FinanceResult['quotes'] = [];
  for (const result of readFinanceToolResults(toolResults, 'eodhdQuote')) {
    if (quotes.length >= 32) break;
    if (typeof result.code !== 'string' || !result.code) continue;
    const timestamp =
      typeof result.timestamp === 'number' &&
      Number.isFinite(result.timestamp) &&
      Math.abs(result.timestamp) <= 8_640_000_000_000
        ? new Date(result.timestamp * 1000).toISOString()
        : undefined;
    quotes.push({
      ticker: result.code.slice(0, 64),
      ...(typeof result.close === 'number' ? { price: result.close } : {}),
      ...(timestamp ? { timestamp } : {}),
    });
  }
  return quotes;
}
