/** Policy inputs for guarding autonomous Obsidian create/update destinations. */
export interface GuardAutonomousObsidianToolsOptions {
  /** Whether autonomous curation is enabled and guards should be applied. */
  autoSave: boolean;
  /** Tools explicitly requested by the classified user intent. */
  intentTools: readonly string[];
  /** Explicit working-note path allowed outside the configured root. */
  workingNotePath?: string;
  /** Established conversation folder whose descendants remain valid after a default-root change. */
  conversationFolder?: string;
  /** Default vault folder beneath which autonomous edits must remain. */
  defaultFolder: string;
}
