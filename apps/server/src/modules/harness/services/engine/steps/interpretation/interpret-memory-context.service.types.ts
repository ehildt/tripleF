/** Rendered memory evidence available for a clarification retry. */
export type InterpretMemoryProbe = {
  /** Combined prompt section containing every non-empty memory lane. */
  section: string;
  /** Number of direct fact-partition hits, retained for diagnostics. */
  factHitCount: number;
};
