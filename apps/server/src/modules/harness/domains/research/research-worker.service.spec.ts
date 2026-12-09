import { describe, expect, it, vi } from 'vitest';

import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import type { ResearchToolProvider } from './research-tool.provider.js';
import { ResearchWorkerService } from './research-worker.service.js';
import type { SearchResultAutoFetchService } from './search-result-auto-fetch.service.js';

function createWorker(toolNames: ExecutableToolName[]): ResearchWorkerService {
  const tools = {
    getAvailableToolNames: vi.fn(() => toolNames),
  } as unknown as ResearchToolProvider;
  return new ResearchWorkerService(
    tools,
    {} as DomainWorkerExecutorService,
    {} as SearchResultAutoFetchService,
  );
}

describe('ResearchWorkerService availability', () => {
  it('combines executable owned tools with declared shared tools', () => {
    expect(
      createWorker(['serperWebSearch', 'webFetch']).resolveAvailability(),
    ).toEqual({
      enabled: true,
      toolNames: ['serperWebSearch', 'webFetch'],
    });
  });

  it('reports inherited Memory and Knowledge tools supplied by the provider', () => {
    expect(
      createWorker([
        'serperWebSearch',
        'webFetch',
        'memory-partition-recall',
        'encyclopedia-search',
        'encyclopedia-read',
      ]).resolveAvailability(),
    ).toEqual({
      enabled: true,
      toolNames: [
        'serperWebSearch',
        'webFetch',
        'memory-partition-recall',
        'encyclopedia-search',
        'encyclopedia-read',
      ],
    });
  });

  it('does not let inherited webFetch enable Research without an owned provider', () => {
    expect(createWorker(['webFetch']).resolveAvailability()).toEqual({
      enabled: false,
      toolNames: ['webFetch'],
      reason: 'missing-credentials',
    });
  });
});
