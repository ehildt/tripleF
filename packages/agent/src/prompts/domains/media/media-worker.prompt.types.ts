import type { TimedDomainWorkerPromptParams } from '../domain-worker.prompt.types.js';

/** Media-specific query bounds and creator restriction for one worker unit. */
export interface MediaWorkerPromptParams extends TimedDomainWorkerPromptParams {
  /** Optional total image count to distribute across media queries. */
  imageCount?: number;
  /** Optional total video count to distribute across media queries. */
  videoCount?: number;
  /** Optional creator/channel restriction copied from the validated request. */
  contentCreator?: string;
}
