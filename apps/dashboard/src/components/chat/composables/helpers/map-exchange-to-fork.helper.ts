import type { Exchange } from '@/stores/chat/conversation/conversation.model';

interface MapExchangeToForkParams {
  exchange: Exchange;
  exchangeId: string;
  requestIds: Map<string, string>;
  sourceSessionId: string;
  sourceConversationId: string;
  targetSessionId: string;
  targetConversationId: string;
  event: string;
  roomId: string;
}

/** Deep-clone one settled exchange and rebind every fork-owned reference. */
export function mapExchangeToFork(params: MapExchangeToForkParams): Exchange {
  const {
    exchange,
    exchangeId,
    requestIds,
    sourceSessionId,
    sourceConversationId,
    targetSessionId,
    targetConversationId,
    event,
    roomId,
  } = params;
  const sourcePrefix = `/api/v1/object-storage/${sourceSessionId}/${sourceConversationId}/`;
  const targetPrefix = `/api/v1/object-storage/${targetSessionId}/${targetConversationId}/`;
  const serialized = JSON.stringify(exchange)
    .split(sourcePrefix)
    .join(targetPrefix);
  const cloned = JSON.parse(serialized) as Exchange;
  const mergedInto = exchange.mergedInto
    ? requestIds.get(exchange.mergedInto)
    : undefined;

  return {
    ...cloned,
    id: exchangeId,
    requestId: exchange.requestId
      ? requestIds.get(exchange.requestId)
      : undefined,
    conversationId: targetConversationId,
    event,
    roomId,
    mergeOrigin: exchange.mergeOrigin
      ?.map((requestId) => requestIds.get(requestId))
      .filter((requestId): requestId is string => Boolean(requestId)),
    mergedInto,
    included: exchange.mergedInto && !mergedInto ? true : exchange.included,
    activity: undefined,
    toolCalls: undefined,
  };
}
