/** Normalized vault locations available to an autonomous Obsidian operation. */
export interface AutonomousObsidianDestinationScope {
  /** Configured vault root; an empty root permits every vault destination. */
  rootFolder: string;
  /** Established conversation folder whose descendants remain valid. */
  conversationFolder?: string;
  /** Exact working-note path allowed for update operations only. */
  workingNotePath?: string;
}
