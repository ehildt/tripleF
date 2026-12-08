import type { FinanceResult } from '@triplef/agent/schemas';

import type { FinanceChartInput } from './map-finance-result.helper.types.js';

const FINANCE_CHART_KINDS = {
  eodhdHistory: 'history',
  eodhdTechnical: 'technical',
  eodhdIntraday: 'intraday',
} as const;

/** Map captured chart outputs to references without embedding raw series. */
export function mapFinanceCharts(
  charts: readonly FinanceChartInput[],
): FinanceResult['charts'] {
  const output: FinanceResult['charts'] = [];
  for (const chart of charts.slice(0, 32)) {
    const kind =
      FINANCE_CHART_KINDS[chart.toolName as keyof typeof FINANCE_CHART_KINDS];
    const data = chart.chartData as { ticker?: unknown } | undefined;
    if (!kind || typeof data?.ticker !== 'string' || !data.ticker) continue;
    output.push({
      ticker: data.ticker.slice(0, 64),
      kind,
      reference: chart.reference.slice(0, 512),
    });
  }
  return output;
}
