import { describe, expect, it, vi } from 'vitest';

import type { MemoryClientConfig } from '../../../memory-client/configs/memory-client-config.adapter.js';
import type { ToolSelectionService } from '../../services/tools/tool-selection.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { ResearchWorkerService } from './research-worker.service.js';
import type { SearchResultAutoFetchService } from './search-result-auto-fetch.service.js';

function createWorker(
  toolNames: ExecutableToolName[],
  memoryEnabled = false,
): ResearchWorkerService {
  const selection = {
    getDefaultTools: vi.fn(() =>
      Object.fromEntries(toolNames.map((toolName) => [toolName, {}])),
    ),
  } as unknown as ToolSelectionService;
  const memoryConfig: MemoryClientConfig = {
    url: 'http://memory:3400',
    enabled: memoryEnabled,
  };
  return new ResearchWorkerService(
    memoryConfig,
    selection,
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

  it('adds declared Memory and encyclopedia inheritance only when Memory is enabled', () => {
    expect(
      createWorker(
        [
          'serperWebSearch',
          'webFetch',
          'encyclopedia-search',
          'encyclopedia-read',
        ],
        true,
      ).resolveAvailability(),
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
