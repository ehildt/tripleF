import type { CoreLoggerService } from '@triplef/core-logger';
import { tool, type ToolSet } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';
import type { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { ObsidianCurationService } from './obsidian-curation.service.js';
import type { ObsidianToolProvider } from './obsidian-tool.provider.js';

const unit: CompiledDomainUnit = {
  id: 'obsidian-1',
  domain: 'obsidian',
  task: 'Save the completed plan',
  dependsOn: [],
  required: true,
  activation: 'classifier',
};

function createContext(autoSave: boolean): DomainUnitContext {
  return {
    requestId: 'req-obsidian',
    unitId: 'obsidian-1',
    domain: 'obsidian',
    filters: { obsidianAutoSave: autoSave },
    model: 'model',
    request: {
      messages: [{ role: 'user', content: 'Save the completed plan' }],
      options: { num_ctx: 4096 },
      stream: false,
      model: 'model',
      keep_alive: '5m',
      think: undefined,
    },
    abortSignal: new AbortController().signal,
    language: 'en',
    getDate: false,
    inputs: [],
    attachments: [],
    documents: [],
    processedMeta: [],
    buffers: [],
    toolResults: [],
  };
}

function createToolSet(names: readonly string[]): ToolSet {
  return Object.fromEntries(
    names.map((name) => [name, tool({ inputSchema: z.unknown() })]),
  );
}

function createService(configured = true) {
  const provider = {
    createOperationTools: vi.fn(
      (_ctx: DomainUnitContext, operations: readonly string[]) =>
        createToolSet(
          operations.map((operation) => {
            if (operation === 'create') return 'obsidianCreateNote';
            if (operation === 'update') return 'obsidianUpdateNote';
            if (operation === 'delete') return 'obsidianDeleteNote';
            if (operation === 'open') return 'obsidianOpenNote';
            return 'obsidianReadNote';
          }),
        ),
    ),
  } as unknown as ObsidianToolProvider;
  const executor = {
    execute: vi.fn(),
  } as unknown as DomainWorkerExecutorService;
  const overrides = {
    getConfig: () =>
      configured
        ? {
            obsidian: {
              enabled: true,
              baseUrl: 'https://obsidian.lan:27124',
              apiKey: 'secret',
              vaultFolder: 'tripleF',
              requestTimeoutMs: 5000,
            },
          }
        : {},
  } as unknown as ProviderOverridesService;
  const service = new ObsidianCurationService(
    { info: vi.fn(), warn: vi.fn() } as unknown as CoreLoggerService,
    overrides,
    provider,
    executor,
  );
  return { service, provider, executor };
}

describe('ObsidianCurationService', () => {
  it('uses typed producer input and resolves the explicit working note', async () => {
    const { service, provider, executor } = createService();
    vi.mocked(executor.execute).mockResolvedValue({
      text: 'Discard this curation prose',
      toolResults: [
        {
          toolName: 'obsidianCreateNote',
          result: { created: true, path: 'tripleF/Completed Plan.md' },
        },
      ],
      usage: { inputTokens: 5, outputTokens: 3 },
    });
    const ctx = createContext(false);
    const inputs = [
      {
        dataType: 'research.result',
        schemaVersion: 1,
        producerUnitId: 'research-1',
        producerDomain: 'research',
        outputRef: 'request-1/research-1/research.result',
        eventId: 'research-event',
        data: { summary: 'Confirmed research findings' },
      },
    ];
    Object.assign(ctx, { inputs });

    const result = await service.curateVault({
      ctx,
      unit,
      task: { operations: ['create', 'open'] },
    });

    expect(provider.createOperationTools).toHaveBeenCalledWith(ctx, [
      'create',
      'open',
    ]);
    const call = vi.mocked(executor.execute).mock.calls[0][0];
    expect(JSON.stringify(call.messages)).toContain(
      'Confirmed research findings',
    );
    expect(call).toEqual(expect.objectContaining({ unit, ctx }));
    expect(result.toolResults.at(-1)?.toolName).toBe('obsidianCreateNote');
    expect(result.workingNotePath).toBe('tripleF/Completed Plan.md');
    expect(result.inputTokens).toBe(5);
    expect(result.outputTokens).toBe(3);
  });

  it('returns a newly confirmed conversation folder from the marked root note', async () => {
    const { service, executor } = createService();
    const ctx = createContext(false);
    ctx.filters.conversationId = 'conversation-123';
    const conversationFolder = 'tripleF/Space Roguelike - conversation-123';
    vi.mocked(executor.execute).mockResolvedValue({
      text: '',
      toolResults: [
        {
          toolName: 'obsidianCreateNote',
          result: {
            created: true,
            path: `${conversationFolder}/Space Roguelike Overview.md`,
            conversationFolder,
          },
        },
      ],
      usage: {},
    });

    const result = await service.curateVault({
      ctx,
      unit,
      task: { operations: ['create'] },
    });

    expect(result.conversationFolder).toBe(conversationFolder);
    expect(result.workingNotePath).toBe(
      `${conversationFolder}/Space Roguelike Overview.md`,
    );
    expect(
      vi.mocked(executor.execute).mock.calls[0][0].messages?.[0],
    ).toMatchObject({
      content: expect.stringContaining(
        'The exact conversation identifier is "conversation-123"',
      ),
    });
  });

  it('fails before selecting tools when Obsidian is not configured', async () => {
    const { service, provider, executor } = createService(false);

    await expect(
      service.curateVault({
        ctx: createContext(false),
        unit,
        task: { operations: ['create'] },
      }),
    ).rejects.toThrow('Obsidian integration is unavailable');
    expect(provider.createOperationTools).not.toHaveBeenCalled();
    expect(executor.execute).not.toHaveBeenCalled();
  });

  it('rethrows the original curation failure', async () => {
    const { service, executor } = createService();
    const failure = new Error('model unavailable');
    vi.mocked(executor.execute).mockRejectedValue(failure);

    await expect(
      service.curateVault({
        ctx: createContext(false),
        unit,
        task: { operations: ['create'] },
      }),
    ).rejects.toBe(failure);
  });
});
