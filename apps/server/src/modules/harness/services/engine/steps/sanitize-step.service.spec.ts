import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import { SocketIOService } from '@triplef/socketio';
import { describe, expect, it, vi } from 'vitest';

import { MemoryEncyclopediaService } from '../../../../memory-client/services/memory-encyclopedia.service.js';
import { SanitizeActionService } from '../../../actions/sanitize.action.js';
import { HarnessContext } from '../../context/harness-context.types.js';

import { SanitizeStepService } from './sanitize-step.service.js';

function createContext(overrides?: Partial<HarnessContext>): HarnessContext {
  return {
    requestId: 'req-1',
    filters: {},
    model: 'model',
    request: {
      messages: [
        { role: 'system', content: 'base' },
        { role: 'user', content: 'find media' },
      ],
      options: {},
      model: 'model',
      keep_alive: '5m',
    },
    processedMeta: [],
    buffers: [],
    stream: false,
    steps: new Map(),
    outputs: {
      intent: { template: 'news', tools: [] } as any,
      toolResults: [{ toolName: 'webSearch', result: { results: [] } }],
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
    },
    done: false,
    ...overrides,
  } as any;
}

describe('SanitizeStepService', () => {
  let service: SanitizeStepService;
  let action: SanitizeActionService;
  let memoryEncyclopedia: MemoryEncyclopediaService;
  let io: SocketIOService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), warn: vi.fn() },
        },
        SanitizeStepService,
        {
          provide: SanitizeActionService,
          useValue: { execute: vi.fn() },
        },
        {
          provide: SocketIOService,
          useValue: {
            emit: vi.fn(),
            emitTo: vi.fn(),
          },
        },
        {
          provide: MemoryEncyclopediaService,
          useValue: {
            indexEncyclopediaDocuments: vi
              .fn()
              .mockResolvedValue({ storedDocs: 1, reusedDocs: 0 }),
          },
        },
      ],
    }).compile();

    service = module.get<SanitizeStepService>(SanitizeStepService);
    action = module.get<SanitizeActionService>(SanitizeActionService);
    memoryEncyclopedia = module.get<MemoryEncyclopediaService>(
      MemoryEncyclopediaService,
    );
    io = module.get<SocketIOService>(SocketIOService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('requires the interpret step output', async () => {
    const ctx = createContext({ outputs: {} as any });
    await expect(service.execute(ctx)).rejects.toThrow(
      'Missing interpret output',
    );
  });

  it('runs the sanitize action and updates the context', async () => {
    const ctx = createContext();
    const messages = [
      { role: 'system', content: 'base' },
      { role: 'user', content: 'Retrieved articles and media (JSON): {}' },
    ];
    const toolResults = [{ toolName: 'webSearch', result: { results: [] } }];

    (action.execute as any).mockResolvedValue({
      messages,
      toolResults,
      verifiedImages: [],
      verifiedVideos: [],
      inputTokens: 0,
      outputTokens: 0,
    });

    await service.execute(ctx);

    expect(action.execute).toHaveBeenCalledWith(
      ctx,
      ctx.outputs.toolResults,
      [],
    );
    expect(ctx.request.messages).toBe(messages);
    expect(ctx.outputs.toolResults).toBe(toolResults);
    const calls = (io.emit as any).mock.calls as [
      string,
      { type: string; data: { key: string } },
    ][];
    const activities = calls
      .map(([, event]) => event)
      .filter((event) => event.type === 'harness:activity');
    expect(activities.map((event) => event.data.key)).toEqual([
      'activity.verifying',
    ]);
  });

  it('reviews memory-only results without announcing link verification', async () => {
    const ctx = createContext({
      outputs: {
        intent: { template: 'text', tools: ['memory-partition-recall'] } as any,
        toolResults: [
          { toolName: 'memory-partition-recall', result: { records: [] } },
        ],
        selectedPlan: [],
        domainDependencies: [],
        domainSubscriptions: [],
        domainResults: [],
        domainEvents: [],
      },
    });
    (action.execute as any).mockResolvedValue({
      messages: [],
      toolResults: ctx.outputs.toolResults,
      verifiedImages: [],
      verifiedVideos: [],
    });

    await service.execute(ctx);

    const calls = (io.emit as any).mock.calls as [
      string,
      { type: string; data: { key: string } },
    ][];
    const activities = calls
      .map(([, event]) => event)
      .filter((event) => event.type === 'harness:activity');
    expect(activities.map((event) => event.data.key)).toEqual([
      'activity.reviewingResults',
    ]);
  });

  it('indexes uploaded documents into the encyclopedia', async () => {
    const ctx = createContext({
      documentSections: [
        {
          name: 'cv.docx',
          text: 'Eugen Hildt',
          url: 'http://object-storage/cv.docx',
        },
      ],
    });
    (action.execute as any).mockResolvedValue({
      messages: [],
      toolResults: [],
      verifiedImages: [],
      verifiedVideos: [],
      inputTokens: 0,
      outputTokens: 0,
    });

    await service.execute(ctx);

    expect(memoryEncyclopedia.indexEncyclopediaDocuments).toHaveBeenCalledWith({
      documents: [
        {
          url: 'http://object-storage/cv.docx',
          title: 'cv.docx',
          content: 'Eugen Hildt',
        },
      ],
      partitionScope: 'global',
    });
  });
});
