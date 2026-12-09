import type { HarnessContext } from '../../../services/context/harness-context.types.js';

/** Build an object-storage API path without exposing the storage service. */
export type BuildVisionFileUrl = (
  sessionId: string | undefined,
  conversationId: string | undefined,
  hash: string,
) => string;

/** Inputs for constructing authoritative visual tasks from parent context. */
export interface BuildVisionTasksParams {
  /** Parent request state used only to compile attachment work. */
  readonly ctx: HarnessContext;
  /** Storage URL construction supplied by the application boundary. */
  readonly buildFileUrl: BuildVisionFileUrl;
}
