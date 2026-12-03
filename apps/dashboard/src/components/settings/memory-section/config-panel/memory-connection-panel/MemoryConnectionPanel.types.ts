export interface MemoryConnectionPanelProps {
  /** Whether connection loading or persistence disables the controls. */
  isLoading: boolean;
  /** Whether System currently manages the shared server/Memory configuration. */
  isShared: boolean;
  /** Whether selecting a local Memory model preloads its weights. */
  warmModelOnSelect: boolean;
  /** Whether warm-up editing is loading, saving, or managed by System. */
  isWarmUpDisabled: boolean;
}

export interface MemoryConnectionPanelEmits {
  /** Reset the memory-owned Ollama connection to its defaults. */
  reset: [];
  /** Commit the current API-key draft. */
  apiKeyCommit: [];
  /** Commit the current host draft. */
  hostCommit: [];
  /** Toggle Memory's local model warm-up preference. */
  warmUpToggle: [];
  /** Focus the masked API-key field so its text can be selected. */
  apiKeyFocus: [event: FocusEvent];
}
