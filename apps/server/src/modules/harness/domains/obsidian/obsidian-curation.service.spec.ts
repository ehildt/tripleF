import { Test } from '@nestjs/testing';
import type { IntentResult, ToolName } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';
import { tool, type ToolSet } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { ObsidianStatusService } from '../../../provider-overrides/services/obsidian-status.service.js';
import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';
import { ToolModelService } from '../../services/tools/tool-model.service.js';
import { ToolSelectionService } from '../../services/tools/tool-selection.service.js';

import { ObsidianCurationService } from './obsidian-curation.service.js';

function createIntent(tools: ToolName[]): IntentResult {
  return {
    template: 'text',
    prompt: 'default',
    tools,
    getDate: true,
    imageCount: 0,
    videoCount: 0,
    reasoning: '',
    contextSummary: '',
    needsClarification: false,
    language: 'en',
    contentLanguages: [],
    contentCreator: '',
    executionPlan: [],
    plan: {},
  };
}

function createContext(autoSave: boolean): HarnessContext {
  return {
    requestId: 'req-obsidian',
    activeDomains: [],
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
    processedMeta: [],
    buffers: [],
    stream: false,
    hasNewImages: false,
    abortSignal: new AbortController().signal,
    steps: new Map(),
    outputs: {
      toolResults: [],
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
    },
    done: false,
  };
}

function createToolSet(names: readonly string[]): ToolSet {
  return Object.fromEntries(
    names.map((name) => [name, tool({ inputSchema: z.unknown() })]),
  );
}

describe('ObsidianCurationService', () => {
  async function createService(options: {
    autoSave: boolean;
    state?: string;
    configured?: boolean;
  }) {
    const module = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), warn: vi.fn() },
        },
        ObsidianCurationService,
        {
          provide: ProviderOverridesService,
          useValue: {
            getConfig: () =>
              options.configured === false
                ? {}
                : {
                    obsidian: {
                      enabled: true,
                      baseUrl: 'https://obsidian.lan:27124',
                      apiKey: 'secret',
                      vaultFolder: 'tripleF',
                      requestTimeoutMs: 5000,
                    },
                  },
          },
        },
        {
          provide: ObsidianStatusService,
          useValue: {
            check: vi
              .fn()
              .mockResolvedValue({ state: options.state ?? 'ready' }),
          },
        },
        {
          provide: ToolSelectionService,
          useValue: {
            selectToolsByName: vi.fn((names: ToolName[]) =>
              createToolSet(names),
            ),
          },
        },
        {
          provide: ToolModelService,
          useValue: { generateWithTools: vi.fn() },
        },
      ],
    }).compile();
    return {
      service: module.get(ObsidianCurationService),
      status: module.get(ObsidianStatusService),
      selection: module.get(ToolSelectionService),
      toolModel: module.get(ToolModelService),
    };
  }

  it('curates with research results and resolves the explicit working note', async () => {
    const { service, status, selection, toolModel } = await createService({
      autoSave: false,
    });
    vi.mocked(toolModel.generateWithTools).mockResolvedValue({
      text: 'Discard this curation prose',
      toolResults: [
        {
          toolName: 'obsidianCreateNote',
          result: { created: true, path: 'tripleF/Completed Plan.md' },
        },
      ],
      usage: { inputTokens: 5, outputTokens: 3 },
    });
    const intent = createIntent([
      'serperWebSearch',
      'obsidianCreateNote',
      'obsidianOpenNote',
    ]);

    const result = await service.curateVault({
      ctx: createContext(false),
      intent,
      researchResults: [
        {
          toolName: 'serperWebSearch',
          result: { results: [], synthesis: 'Confirmed research findings' },
        },
      ],
    });

    expect(selection.selectToolsByName).toHaveBeenCalledWith(
      [
        'obsidianSearchNotes',
        'obsidianReadNote',
        'obsidianCreateNote',
        'obsidianOpenNote',
      ],
      undefined,
      undefined,
      undefined,
      'en',
    );
    const call = vi.mocked(toolModel.generateWithTools).mock.calls[0][0];
    expect(JSON.stringify(call.messages)).toContain(
      'Confirmed research findings',
    );
    expect(call).toEqual(
      expect.objectContaining({ maxSteps: 5, hasMandatoryTools: true }),
    );
    expect(result.toolResults.at(-1)?.toolName).toBe('obsidianCreateNote');
    expect(result.workingNotePath).toBe('tripleF/Completed Plan.md');
    expect(result.inputTokens).toBe(5);
    expect(result.outputTokens).toBe(3);
    expect(status.check).not.toHaveBeenCalled();
  });

  it('returns a newly confirmed conversation folder from the marked root note', async () => {
    const { service, toolModel } = await createService({ autoSave: false });
    const ctx = createContext(false);
    ctx.filters.conversationId = 'conversation-123';
    const conversationFolder = 'tripleF/Space Roguelike - conversation-123';
    vi.mocked(toolModel.generateWithTools).mockResolvedValue({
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
      intent: createIntent(['obsidianCreateNote']),
      researchResults: [],
    });

    expect(result.conversationFolder).toBe(conversationFolder);
    expect(result.workingNotePath).toBe(
      `${conversationFolder}/Space Roguelike Overview.md`,
    );
    expect(
      vi.mocked(toolModel.generateWithTools).mock.calls[0][0].messages[0],
    ).toMatchObject({
      content: expect.stringContaining(
        'The exact conversation identifier is "conversation-123"',
      ),
    });
  });

  it('skips autonomous curation during a known outage', async () => {
    const { service, selection, toolModel } = await createService({
      autoSave: true,
      state: 'unreachable',
    });

    const result = await service.curateVault({
      ctx: createContext(true),
      intent: createIntent([]),
      researchResults: [],
    });

    expect(result).toEqual({
      toolResults: [],
      inputTokens: 0,
      outputTokens: 0,
      workingNotePath: undefined,
    });
    expect(toolModel.generateWithTools).not.toHaveBeenCalled();
    expect(selection.selectToolsByName).not.toHaveBeenCalled();
  });

  it('does not select tools when the Obsidian integration is not configured', async () => {
    const { service, status, selection, toolModel } = await createService({
      autoSave: false,
      configured: false,
    });

    const result = await service.curateVault({
      ctx: createContext(false),
      intent: createIntent(['obsidianCreateNote']),
      researchResults: [],
    });

    expect(result.toolResults).toEqual([]);
    expect(status.check).not.toHaveBeenCalled();
    expect(selection.selectToolsByName).not.toHaveBeenCalled();
    expect(toolModel.generateWithTools).not.toHaveBeenCalled();
  });

  it('continues with an empty result when curation fails', async () => {
    const { service, toolModel } = await createService({ autoSave: false });
    vi.mocked(toolModel.generateWithTools).mockRejectedValue(
      new Error('model unavailable'),
    );

    await expect(
      service.curateVault({
        ctx: createContext(false),
        intent: createIntent(['obsidianCreateNote']),
        researchResults: [],
      }),
    ).resolves.toEqual({
      toolResults: [],
      inputTokens: 0,
      outputTokens: 0,
      workingNotePath: undefined,
    });
  });
});
