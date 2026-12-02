/** Conversation and vault settings interpolated into the curation policy. */
export interface ObsidianCurationPromptOptions {
  /** Whether the conversation granted standing autonomous create/update permission. */
  autonomous: boolean;
  /** An explicitly adopted working note, if one is bound to the conversation. */
  workingNotePath?: string;
  /** Configured root for newly created autonomous notes. */
  defaultFolder?: string;
}
