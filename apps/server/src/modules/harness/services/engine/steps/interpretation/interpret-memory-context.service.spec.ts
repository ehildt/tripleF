import type { IntentResult } from '@triplef/agent/schemas';
import { describe, expect, it, vi } from 'vitest';

import type { MemoryCognitionService } from '../../../../../memory-client/services/memory-cognition.service.js';
import type { MemoryOverridesService } from '../../../../../memory-client/services/memory-overrides.service.js';
import type { MemoryPartitionRecordsService } from '../../../../../memory-client/services/memory-partition-records.service.js';
import type { MemorySynopsesService } from '../../../../../memory-client/services/memory-synopses.service.js';
import { createHarnessContext } from '../test-fixtures/create-harness-context.fixture.js';
import { createIntentResult } from '../test-fixtures/create-intent-result.fixture.js';

import { InterpretMemoryContextService } from './interpret-memory-context.service.js';

function createServices() {
  const memoryRecords = {
    searchByText: vi.fn(),
  } as unknown as MemoryPartitionRecordsService;
  const memorySynopses = {
    searchSynopses: vi.fn(),
  } as unknown as MemorySynopsesService;
  const memoryCognition = {
    getCognition: vi.fn(),
  } as unknown as MemoryCognitionService;
  const memoryOverrides = {
    getOverrides: vi.fn(),
  } as unknown as MemoryOverridesService;
  vi.mocked(memoryRecords.searchByText).mockResolvedValue([]);
  vi.mocked(memorySynopses.searchSynopses).mockResolvedValue([]);
  vi.mocked(memoryCognition.getCognition).mockResolvedValue({
    profile: null,
    insights: [],
    convictions: [],
    episodeProbeLimit: 3,
  });
  vi.mocked(memoryOverrides.getOverrides).mockResolvedValue({
    cognitionLimit: 20,
    baseline: 20,
    overridden: false,
    episodeRecencyWeight: 0.2,
    episodeRecencyScaleSeconds: 86_400,
    episodeRecencyMidpoint: 0.5,
    episodeProbeLimit: 3,
    episodeScoreThreshold: 0.2,
  });
  return {
    service: new InterpretMemoryContextService(
      memoryRecords,
      memorySynopses,
      memoryCognition,
      memoryOverrides,
    ),
    memoryRecords,
    memoryCognition,
  };
}

function clarificationIntent(): IntentResult {
  return createIntentResult({
    needsClarification: true,
    clarificationQuestion: 'What do you mean?',
  });
}

describe('InterpretMemoryContextService', () => {
  it('resolves the configured persona name', async () => {
    const { service, memoryCognition } = createServices();
    vi.mocked(memoryCognition.getCognition).mockResolvedValue({
      profile: JSON.stringify({ persona: { name: ' Shinku ' } }),
      insights: [],
      convictions: [],
      episodeProbeLimit: 3,
    });

    await expect(
      service.resolvePersonaName(createHarnessContext({ sessionId: 'sess-1' })),
    ).resolves.toBe('Shinku');
  });

  it('degrades to no persona when the cognition read fails', async () => {
    const { service, memoryCognition } = createServices();
    vi.mocked(memoryCognition.getCognition).mockRejectedValue(
      new Error('down'),
    );

    await expect(
      service.resolvePersonaName(createHarnessContext({ sessionId: 'sess-1' })),
    ).resolves.toBeUndefined();
  });

  it('skips probing when there is no memory partition', async () => {
    const { service, memoryRecords } = createServices();

    await expect(
      service.createProbe(
        createHarnessContext({ sessionId: undefined }),
        clarificationIntent(),
      ),
    ).resolves.toBeUndefined();
    expect(memoryRecords.searchByText).not.toHaveBeenCalled();
  });

  it('builds a fact probe from the latest request and returns its hit count', async () => {
    const { service, memoryRecords } = createServices();
    vi.mocked(memoryRecords.searchByText).mockImplementation(async (params) =>
      'memoryPartition' in params
        ? ([{ text: 'User prefers concise answers.' }] as Awaited<
            ReturnType<MemoryPartitionRecordsService['searchByText']>
          >)
        : [],
    );
    const ctx = createHarnessContext({
      memoryPartition: 'sess-1',
      sessionId: 'sess-1',
      lastUserPrompt: 'what did I say about tone?',
      request: {
        messages: [{ role: 'user', content: 'what did I say about tone?' }],
        options: { num_ctx: undefined },
        model: 'model',
        keep_alive: '5m',
        stream: false,
        think: false,
      },
    });

    const probe = await service.createProbe(ctx, {
      ...clarificationIntent(),
      contextSummary: 'Preferred response tone',
    });

    expect(probe?.factHitCount).toBe(1);
    expect(probe?.section).toContain('User prefers concise answers.');
    expect(memoryRecords.searchByText).toHaveBeenCalledWith(
      expect.objectContaining({
        memoryPartition: 'sess-1',
        text: 'what did I say about tone?\nPreferred response tone',
      }),
    );
  });

  it('returns no probe when every memory lane is empty', async () => {
    const { service } = createServices();

    await expect(
      service.createProbe(
        createHarnessContext({
          sessionId: 'sess-1',
          lastUserPrompt: 'which one?',
        }),
        clarificationIntent(),
      ),
    ).resolves.toBeUndefined();
  });
});
