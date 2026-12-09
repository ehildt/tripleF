import type { InputMessage } from '@triplef/ai-sdk';

import type { DomainResolvedInput } from '../../registry/domain-unit-context.model.js';

/** Inputs for the isolated typed Obsidian execution call. */
export interface BuildObsidianCurationMessagesParams {
  /** Isolated conversation messages retained for an explicit vault operation. */
  messages: readonly InputMessage[];
  /** Self-contained task from the compiled Obsidian execution unit. */
  task: string;
  /** Validated typed producer inputs serialized as bounded model context. */
  inputs: readonly DomainResolvedInput[];
  /** Whether the conversation permits autonomous create/update curation. */
  autoSave: boolean;
  /** Vault-relative working note explicitly adopted by the conversation. */
  workingNotePath?: string;
  /** Default integration root beneath which new conversation folders are created. */
  defaultFolder: string;
  /** Exact identifier suffixed to the first conversation root folder. */
  conversationId?: string;
  /** Previously confirmed conversation folder, if one has been established. */
  conversationFolder?: string;
}
