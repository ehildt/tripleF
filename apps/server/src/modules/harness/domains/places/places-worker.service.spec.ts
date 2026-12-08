import { describe, expect, it, vi } from 'vitest';

import type { ToolSelectionService } from '../../services/tools/tool-selection.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { PlacesWorkerService } from './places-worker.service.js';

function createWorker(toolNames: ExecutableToolName[]): PlacesWorkerService {
  const selection = {
    getDefaultTools: vi.fn(() =>
      Object.fromEntries(toolNames.map((toolName) => [toolName, {}])),
    ),
  } as unknown as ToolSelectionService;
  return new PlacesWorkerService(selection, {} as DomainWorkerExecutorService);
}

describe('PlacesWorkerService availability', () => {
  it('keeps declared place and review tools present in the executable catalog', () => {
    expect(
      createWorker([
        'brightDataPlacesSearch',
        'serperBusinessReviewsSearch',
      ]).resolveAvailability(),
    ).toEqual({
      enabled: true,
      toolNames: ['brightDataPlacesSearch', 'serperBusinessReviewsSearch'],
    });
  });

  it('is disabled when no owned place or review tool is executable', () => {
    expect(createWorker([]).resolveAvailability()).toEqual({
      enabled: false,
      toolNames: [],
      reason: 'missing-credentials',
    });
  });
});
