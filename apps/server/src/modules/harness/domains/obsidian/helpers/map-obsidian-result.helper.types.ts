import type { ToolResult } from '@triplef/ai-sdk';

/** Inputs for mapping executed vault tools into the public Obsidian result. */
export interface MapObsidianResultParams {
  /** Raw structured vault tool results from this isolated unit. */
  readonly toolResults: ToolResult[];
  /** Optional model-authored ambiguity question; no writes may accompany it. */
  readonly clarification?: string;
  /** Validated working-note path retained when the binding remains set. */
  readonly workingNotePath?: string | null;
  /** Newly confirmed conversation root, if one was established. */
  readonly conversationFolder?: string;
}

/** Minimal structural fields read from Obsidian tool envelopes. */
export interface ObsidianToolEnvelope {
  /** Provider/tool success marker. */
  ok?: boolean;
  /** Stable provider error or stop code. */
  code?: string;
  /** Safe diagnostic supplied by the tool. */
  message?: string;
  /** Vault-relative note path. */
  path?: string;
  /** Bounded search matches carrying note paths. */
  results?: Array<{ path?: string }>;
  /** Successful create marker. */
  created?: boolean;
  /** Successful update marker. */
  updated?: boolean;
  /** Successful trash/delete marker. */
  deleted?: boolean;
  /** Successful open marker. */
  opened?: boolean;
}
