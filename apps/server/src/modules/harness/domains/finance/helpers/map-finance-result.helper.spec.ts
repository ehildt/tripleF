import { describe, expect, it } from 'vitest';

import { mapFinanceResult } from './map-finance-result.helper.js';

describe('mapFinanceResult', () => {
  it('maps instruments, quotes, and news while retaining only chart references', () => {
    expect(
      mapFinanceResult(
        [
          {
            toolName: 'eodhdSearch',
            result: {
              results: [{ code: 'AAPL.US', name: 'Apple', exchange: 'NASDAQ' }],
            },
          },
          {
            toolName: 'eodhdQuote',
            result: {
              results: [
                { code: 'AAPL.US', close: 200, timestamp: 1_700_000_000 },
              ],
            },
          },
          {
            toolName: 'eodhdNews',
            result: {
              results: [
                {
                  link: 'https://news.example/apple',
                  title: 'Apple news',
                  content: 'Summary',
                  date: '2026-04-01',
                },
              ],
            },
          },
        ],
        [
          {
            toolName: 'eodhdHistory',
            chartData: {
              ticker: 'AAPL.US',
              points: [{ date: '2026-01-01', close: 190 }],
            },
            reference: 'request-1/finance-1/chart/0',
          },
        ],
      ),
    ).toEqual({
      instruments: [{ ticker: 'AAPL.US', name: 'Apple', exchange: 'NASDAQ' }],
      quotes: [
        {
          ticker: 'AAPL.US',
          price: 200,
          timestamp: '2023-11-14T22:13:20.000Z',
        },
      ],
      articles: [
        {
          url: 'https://news.example/apple',
          title: 'Apple news',
          snippet: 'Summary',
          publishedAt: '2026-04-01',
        },
      ],
      charts: [
        {
          ticker: 'AAPL.US',
          kind: 'history',
          reference: 'request-1/finance-1/chart/0',
        },
      ],
    });
  });
});
