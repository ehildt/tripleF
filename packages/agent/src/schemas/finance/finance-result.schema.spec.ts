import { describe, expect, it } from 'vitest';

import { FinanceResultDataDescriptor, FinanceResultSchema } from './finance-result.schema.js';

describe('FinanceResultSchema', () => {
  it('accepts bounded market data and chart references', () => {
    const result = {
      instruments: [{ ticker: 'ABC.US', name: 'Example' }],
      quotes: [{ ticker: 'ABC.US', price: 12.5, currency: 'USD' }],
      articles: [{ url: 'https://example.com/finance', title: 'Market news' }],
      charts: [{ ticker: 'ABC.US', kind: 'history' as const, reference: 'chart-1' }],
    };

    expect(FinanceResultSchema.parse(result)).toEqual(result);
    expect(FinanceResultDataDescriptor).toMatchObject({
      dataType: 'finance.result',
      schemaVersion: 1,
      schema: FinanceResultSchema,
    });
  });

  it('rejects raw series and invalid chart kinds', () => {
    expect(
      FinanceResultSchema.safeParse({
        instruments: [],
        quotes: [],
        articles: [],
        charts: [{ ticker: 'ABC.US', kind: 'raw-series', reference: 'chart-1' }],
      }).success,
    ).toBe(false);
  });
});
