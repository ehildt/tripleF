import type {
  EodhdConfig,
  ToolConfigSnapshot,
  ToolDependencies,
} from '@triplef/agent/tools';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EodhdClient } from '../../../../stock-data/providers/eodhd/eodhd-client.js';

import { createEodhdNews } from './news.tool.js';

function makeDeps(enabled: boolean, snippetChars = 0): ToolDependencies {
  const eodhd = {
    enabled,
    apiKey: enabled ? 'test-key' : undefined,
    news: { enabled, results: 10, snippetChars },
  } as EodhdConfig;
  return {
    getLiveConfig: () => ({ eodhd }) as ToolConfigSnapshot,
    logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
  };
}

async function executeNews(deps: ToolDependencies) {
  const newsTool = createEodhdNews(deps);
  if (!newsTool.execute) throw new Error('Expected news execute to be defined');
  return newsTool.execute(
    { ticker: 'NVDA.US', limit: 5 },
    { toolCallId: 'news-test', messages: [] },
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createEodhdNews', () => {
  it('reports when the news client is disabled', async () => {
    await expect(executeNews(makeDeps(false))).resolves.toEqual({
      results: [],
      error: 'EODHD news is not enabled or no API key configured',
    });
  });

  it('maps articles with the configured snippet cap', async () => {
    const news = vi.spyOn(EodhdClient.prototype, 'news').mockResolvedValue([
      {
        title: 'Headline',
        link: 'https://www.example.com/article',
        date: '2026-01-01',
        content: 'abcdefgh',
      },
    ]);

    await expect(executeNews(makeDeps(true, 3))).resolves.toEqual({
      results: [
        {
          title: 'Headline',
          url: 'https://www.example.com/article',
          source: 'example.com',
          date: '2026-01-01',
          snippet: expect.stringMatching(/^abc\n\[TRUNCATED/),
        },
      ],
    });
    expect(news).toHaveBeenCalledWith('NVDA.US', 5);
  });

  it('normalizes upstream errors', async () => {
    vi.spyOn(EodhdClient.prototype, 'news').mockRejectedValue(
      new Error('upstream down'),
    );

    await expect(executeNews(makeDeps(true))).resolves.toEqual({
      error: 'upstream down',
      rateLimited: false,
    });
  });
});
