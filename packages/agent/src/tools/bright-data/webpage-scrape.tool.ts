import { type Tool, tool } from 'ai';

import { BRIGHT_DATA_TIMEOUT_MS } from '../constants/search-timeout.constant.js';
import type { ToolDependencies } from '../types/tool-dependencies.types.js';

import { requestBrightData } from './bright-data-client.js';
import { type BrightDataWebpageScrapeInput, brightDataWebpageScrapeSchema } from './webpage-scrape.schema.js';
import type { BrightDataWebpageScrapeResponse } from './webpage-scrape.types.js';

export function createBrightDataWebpageScrape(deps: ToolDependencies): Tool {
  return tool({
    description:
      'Fetch and render a full webpage using Bright Data Web Unlocker API. Returns clean Markdown text with its title. Use for pages behind anti-bot protection that plain fetch cannot reach.',
    inputSchema: brightDataWebpageScrapeSchema,
    execute: async ({ url }: BrightDataWebpageScrapeInput) => {
      const cfg = deps.getLiveConfig().brightData;
      if (!cfg.enabled || !cfg.apiKey || !cfg.unlockerZone) {
        return {
          content: '',
          error: 'Bright Data webpage scrape is not enabled',
        };
      }
      if (!cfg.scrape.enabled) {
        return {
          content: '',
          error: 'Bright Data webpage scrape is not enabled',
        };
      }

      try {
        const data = (await requestBrightData(cfg.apiKey, cfg.unlockerZone, url, {
          markdown: true,
          timeoutMs: BRIGHT_DATA_TIMEOUT_MS,
        })) as BrightDataWebpageScrapeResponse;
        const content = data.text || '';
        return { url, content, title: '' };
      } catch (err) {
        return { content: '', error: String(err) };
      }
    },
  });
}
