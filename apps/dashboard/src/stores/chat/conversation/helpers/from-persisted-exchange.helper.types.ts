import type { Exchange } from '../conversation.model';

/**
 * A persisted exchange carrying the server-owned wire keys for the assistant
 * response payload. Data written with the client field names wins when both
 * spellings are present.
 */
export type PersistedExchange = Exchange & {
  /** Legacy server wire key for the structured assistant response. */
  harnessData?: Exchange['responseData'];
  /** Legacy server wire key for the assistant response template identifier. */
  harnessTemplate?: string;
};
