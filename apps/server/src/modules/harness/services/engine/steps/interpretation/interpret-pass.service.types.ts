/** Optional memory-derived context for one classifier invocation. */
export type InterpretPassOptions = {
  /** Rendered memory-probe block injected into the classify system message. */
  memoryProbe?: string;
  /** User-configured AI persona name used to recognize direct address. */
  personaName?: string;
};
