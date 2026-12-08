/** Captured chart output and its stable reference, kept separate from raw tool results. */
export interface FinanceChartInput {
  /** EODHD tool that produced the chart. */
  readonly toolName: string;
  /** Original chart payload, inspected only for its ticker. */
  readonly chartData: unknown;
  /** Stable reference used by the client to retrieve or correlate chart data. */
  readonly reference: string;
}
