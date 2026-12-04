export interface ExchangeActions {
  retryExchange: (exchangeId: string) => Promise<void>;
}
