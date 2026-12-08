import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

const FinanceInstrumentSchema = z.strictObject({
  ticker: z.string().trim().min(1).max(64),
  name: z.string().max(512).optional(),
  exchange: z.string().max(128).optional(),
});

const FinanceQuoteSchema = z.strictObject({
  ticker: z.string().trim().min(1).max(64),
  price: z.number().finite().optional(),
  currency: z.string().max(16).optional(),
  timestamp: z.string().max(128).optional(),
});

const FinanceArticleSchema = z.strictObject({
  url: z.url().max(2048),
  title: z.string().max(512).optional(),
  snippet: z.string().max(8000).optional(),
  publishedAt: z.string().max(128).optional(),
});

const FinanceChartReferenceSchema = z.strictObject({
  ticker: z.string().trim().min(1).max(64),
  kind: z.enum(['history', 'technical', 'intraday']),
  reference: z.string().trim().min(1).max(512),
});

/** Bounded market data, financial news, and chart references without raw series. */
export const FinanceResultSchema = z.strictObject({
  instruments: z.array(FinanceInstrumentSchema).max(32),
  quotes: z.array(FinanceQuoteSchema).max(32),
  articles: z.array(FinanceArticleSchema).max(64),
  charts: z.array(FinanceChartReferenceSchema).max(32),
});

/** Exact-version descriptor for finance handoffs. */
export const FinanceResultDataDescriptor = {
  dataType: 'finance.result',
  schemaVersion: 1,
  schema: FinanceResultSchema,
} as const satisfies DomainDataDescriptor<typeof FinanceResultSchema>;

/** Validated finance output; large OHLCV and technical series stay server-side. */
export type FinanceResult = z.infer<typeof FinanceResultSchema>;
