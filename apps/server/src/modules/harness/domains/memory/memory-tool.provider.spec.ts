import { describe, expect, it, vi } from 'vitest';

import type { MemoryCognitionService } from '../../../memory-client/services/memory-cognition.service.js';
import type { MemoryPartitionRecordsService } from '../../../memory-client/services/memory-partition-records.service.js';

import { MemoryToolProvider } from './memory-tool.provider.js';

describe('MemoryToolProvider', () => {
  it('never exposes mutations through the read-only execution lane', () => {
    const provider = new MemoryToolProvider(
      { searchByText: vi.fn() } as unknown as MemoryPartitionRecordsService,
      {
        deleteCognitionRecords: vi.fn(),
        deleteCognition: vi.fn(),
      } as unknown as MemoryCognitionService,
      { enabled: true, url: 'http://memory:3400' },
    );

    expect(Object.keys(provider.createReadOnlyTools())).toEqual([
      'memory-partition-recall',
    ]);
  });
});
