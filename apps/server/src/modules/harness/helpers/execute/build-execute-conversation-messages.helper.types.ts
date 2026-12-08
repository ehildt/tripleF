import type { ExecuteMessagesContext } from './build-execute-messages.helper.types.js';

/** Inputs for selecting execute history and attaching current image buffers. */
export interface BuildExecuteConversationMessagesParams {
  /** Structural harness context slice containing request messages and intent. */
  ctx: ExecuteMessagesContext;
  /** Current image buffers attached to the latest selected user turn. */
  buffers: Buffer[];
}
