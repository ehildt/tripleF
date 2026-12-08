import { FINANCE_MARKET_QUERY_GUIDANCE } from '../finance-query.prompt.js';

/**
 * Prompt note reinforcing that stock-market charts render only from the series
 * streamed by eodhdHistory, so the model must call it for every instrument.
 */
export function buildStockmarketNote(template: string | undefined): string {
  if (template !== 'stockmarketitem' && template !== 'stockmarketlist') {
    return '';
  }
  return `\n${FINANCE_MARKET_QUERY_GUIDANCE}`;
}
