import type { Exchange } from '../conversation.model';
import type { PersistedExchange } from './to-persisted-exchange.helper.types';

/** Rename the client model fields onto the server-owned wire keys. */
export function toPersistedExchange(exchange: Exchange): PersistedExchange {
  const { responseData, responseTemplate, ...rest } = exchange;
  return {
    ...rest,
    harnessData: responseData,
    harnessTemplate: responseTemplate,
  };
}
