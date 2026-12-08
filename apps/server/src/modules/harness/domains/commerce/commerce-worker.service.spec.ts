import { describe, expect, it, vi } from 'vitest';

import type { ToolSelectionService } from '../../services/tools/tool-selection.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { CommerceWorkerService } from './commerce-worker.service.js';

function createWorker(toolNames: ExecutableToolName[]): CommerceWorkerService {
  const selection = {
    getDefaultTools: vi.fn(() =>
      Object.fromEntries(toolNames.map((toolName) => [toolName, {}])),
    ),
  } as unknown as ToolSelectionService;
  return new CommerceWorkerService(
    selection,
    {} as DomainWorkerExecutorService,
  );
}

describe('CommerceWorkerService availability', () => {
  it('keeps only declared shopping tools present in the executable catalog', () => {
    expect(
      createWorker([
        'brightDataShoppingSearch',
        'serperShoppingSearch',
      ]).resolveAvailability(),
    ).toEqual({
      enabled: true,
      toolNames: ['brightDataShoppingSearch', 'serperShoppingSearch'],
    });
  });

  it('is disabled when no owned shopping tool is executable', () => {
    expect(createWorker([]).resolveAvailability()).toEqual({
      enabled: false,
      toolNames: [],
      reason: 'missing-credentials',
    });
  });
});
