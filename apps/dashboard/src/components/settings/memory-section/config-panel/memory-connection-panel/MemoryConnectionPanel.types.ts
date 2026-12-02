export interface MemoryConnectionPanelProps {
  /** Whether connection loading or persistence disables the controls. */
  isLoading: boolean;
}

export interface MemoryConnectionPanelEmits {
  /** Reset the memory-owned Ollama connection to its defaults. */
  reset: [];
  /** Commit the current API-key draft. */
  apiKeyCommit: [];
  /** Commit the current host draft. */
  hostCommit: [];
  /** Focus the masked API-key field so its text can be selected. */
  apiKeyFocus: [event: FocusEvent];
}
