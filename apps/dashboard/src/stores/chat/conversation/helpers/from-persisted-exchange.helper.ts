import type { Exchange } from '../conversation.model';
import type { PersistedExchange } from './from-persisted-exchange.helper.types';

/** Rename the server-owned wire keys onto the client model field names. */
export function fromPersistedExchange(exchange: PersistedExchange): Exchange {
  const { harnessData, harnessTemplate, ...rest } = exchange;
  return {
    ...rest,
    responseData: exchange.responseData ?? harnessData,
    responseTemplate: exchange.responseTemplate ?? harnessTemplate,
  };
}
