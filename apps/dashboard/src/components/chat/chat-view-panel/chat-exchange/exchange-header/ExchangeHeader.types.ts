import type { Exchange } from '@/stores/chat/conversation/conversation.model';

/** Conversation exchange and lifecycle values rendered by the exchange header. */
export interface ExchangeHeaderProps {
  /** Exchange whose metadata, activity, and available actions are displayed. */
  exchange: Exchange;
  /** Whether this is a user exchange with the compact metadata-only header. */
  isUser: boolean;
  /** Whether the assistant response reached its terminal successful state. */
  isDone: boolean;
  /** Whether the assistant response failed and offers retry. */
  isError: boolean;
  /** Whether the harness is still preparing or executing the exchange. */
  isPending: boolean;
  /** Whether response content is currently streaming. */
  isStreaming: boolean;
}
