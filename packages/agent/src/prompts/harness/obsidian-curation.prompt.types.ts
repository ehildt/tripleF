/** Conversation and vault settings interpolated into the curation policy. */
export interface ObsidianCurationPromptOptions {
  /** Whether the conversation granted standing autonomous create/update permission. */
  autonomous: boolean;
  /** An explicitly adopted working note, if one is bound to the conversation. */
  workingNotePath?: string;
  /** Configured integration root beneath which new conversation folders are created. */
  defaultFolder?: string;
  /** Stable conversation identifier appended in full to a newly established root folder. */
  conversationId?: string;
  /** Previously confirmed conversation root, reused unchanged when present. */
  conversationFolder?: string;
}
