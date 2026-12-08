import type { FinanceResult } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { readFinanceToolResults } from './read-finance-tool-results.helper.js';

/** Map normalized EODHD search rows to bounded Finance instruments. */
export function mapFinanceInstruments(
  toolResults: ToolEntry[],
): FinanceResult['instruments'] {
  const instruments: FinanceResult['instruments'] = [];
  for (const result of readFinanceToolResults(toolResults, 'eodhdSearch')) {
    if (instruments.length >= 32) break;
    if (typeof result.code !== 'string' || !result.code) continue;
    instruments.push({
      ticker: result.code.slice(0, 64),
      ...(typeof result.name === 'string'
        ? { name: result.name.slice(0, 512) }
        : {}),
      ...(typeof result.exchange === 'string'
        ? { exchange: result.exchange.slice(0, 128) }
        : {}),
    });
  }
  return instruments;
}
