/** Remove every exchange associated with a request from one JSON snapshot. */
export function pruneConversationRequest(
  content: Record<string, unknown>,
  requestId: string | undefined,
  exchangeIds: readonly string[],
): Record<string, unknown> {
  if (!Array.isArray(content.exchanges)) return content;
  const removedIds = new Set(exchangeIds);

  return {
    ...content,
    exchanges: content.exchanges.filter((exchange: unknown) => {
      if (!exchange || typeof exchange !== 'object') return true;
      const candidate = exchange as Record<string, unknown>;
      const matchesRequest =
        requestId !== undefined && candidate.requestId === requestId;
      const matchesExchange =
        typeof candidate.id === 'string' && removedIds.has(candidate.id);
      return !matchesRequest && !matchesExchange;
    }),
  };
}
