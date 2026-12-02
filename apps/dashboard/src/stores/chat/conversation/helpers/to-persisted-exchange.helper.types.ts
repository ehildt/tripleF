import type { Exchange } from '../conversation.model';

/**
 * The server-owned wire spelling of an exchange. The assistant response
 * payload persists under legacy keys while the client model uses response keys.
 */
export type PersistedExchange = Omit<
  Exchange,
  'responseData' | 'responseTemplate'
> & {
  /** Legacy server wire key for the structured assistant response. */
  harnessData?: Exchange['responseData'];
  /** Legacy server wire key for the assistant response template identifier. */
  harnessTemplate?: string;
};
