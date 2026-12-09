import { describe, expect, it, vi } from 'vitest';

import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import type { MediaToolProvider } from './media-tool.provider.js';
import { MediaWorkerService } from './media-worker.service.js';

function createWorker(toolNames: ExecutableToolName[]): MediaWorkerService {
  const tools = {
    getAvailableToolNames: vi.fn(() => toolNames),
  } as unknown as MediaToolProvider;
  return new MediaWorkerService(tools, {} as DomainWorkerExecutorService);
}

describe('MediaWorkerService availability', () => {
  it('keeps declared media tools present in the executable catalog', () => {
    expect(
      createWorker([
        'serperImageSearch',
        'youtubeVideoSearch',
      ]).resolveAvailability(),
    ).toEqual({
      enabled: true,
      toolNames: ['serperImageSearch', 'youtubeVideoSearch'],
    });
  });

  it('is disabled when no owned media tool is executable', () => {
    expect(createWorker([]).resolveAvailability()).toEqual({
      enabled: false,
      toolNames: [],
      reason: 'missing-credentials',
    });
  });
});
