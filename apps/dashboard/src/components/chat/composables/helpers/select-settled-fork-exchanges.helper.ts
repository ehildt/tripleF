import type { Exchange } from '@/stores/chat/conversation/conversation.model';

function groupForkTurns(exchanges: Exchange[]): Exchange[][] {
  const groups: Exchange[][] = [];
  const requestGroups = new Map<string, Exchange[]>();

  for (const exchange of exchanges) {
    if (exchange.requestId) {
      const existing = requestGroups.get(exchange.requestId);
      if (existing) {
        existing.push(exchange);
        continue;
      }
      const group = [exchange];
      requestGroups.set(exchange.requestId, group);
      groups.push(group);
      continue;
    }

    const previousGroup = groups.at(-1);
    const previous = previousGroup?.at(-1);
    if (
      previousGroup &&
      previous &&
      !previous.requestId &&
      previous.role === 'user' &&
      exchange.role === 'assistant'
    ) {
      previousGroup.push(exchange);
    } else {
      groups.push([exchange]);
    }
  }

  return groups;
}

function isEligibleForkTurn(
  group: Exchange[],
  triggeringRequestId: string,
): boolean {
  const isTrigger = group.some(
    (exchange) => exchange.requestId === triggeringRequestId,
  );
  const isComplete =
    group.some((exchange) => exchange.role === 'user') &&
    group.some((exchange) => exchange.role === 'assistant');
  const isSettled = group.every(
    (exchange) => exchange.status === 'done' || exchange.status === 'error',
  );
  return !isTrigger && isComplete && isSettled;
}

/** Select only complete, settled request turns for a whole-conversation fork. */
export function selectSettledForkExchanges(
  exchanges: Exchange[],
  triggeringRequestId: string,
): Exchange[] {
  const eligible = new Set(
    groupForkTurns(exchanges)
      .filter((group) => isEligibleForkTurn(group, triggeringRequestId))
      .flat(),
  );
  return exchanges.filter((exchange) => eligible.has(exchange));
}
