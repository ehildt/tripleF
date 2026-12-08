import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import { SocketIOService } from '@triplef/socketio';
import { describe, expect, it, vi } from 'vitest';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import { RespondActionService } from '../../../actions/respond.action.js';
import { HarnessContext } from '../../context/harness-context.types.js';
import { ShownMediaService } from '../../response/shown-media.service.js';

import { RespondStepService } from './respond-step.service.js';

function createContext(): HarnessContext {
  return {
    requestId: 'req-1',
    filters: {},
    model: 'model',
    request: { messages: [], options: {}, model: 'model', keep_alive: '5m' },
    processedMeta: [],
    buffers: [],
    stream: false,
    steps: new Map(),
    outputs: {
      toolResults: [],
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
    },
    done: false,
  } as any;
}

describe('RespondStepService', () => {
  let service: RespondStepService;
  let action: RespondActionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), error: vi.fn() },
        },
        RespondStepService,
        {
          provide: RespondActionService,
          useValue: { execute: vi.fn() },
        },
        {
          provide: SocketIOService,
          useValue: { emit: vi.fn(), emitTo: vi.fn() },
        },
        {
          provide: ObjectStorageService,
          useValue: { objectExists: vi.fn().mockResolvedValue(true) },
        },
        {
          provide: ShownMediaService,
          useValue: {
            lookupKeys: vi.fn().mockResolvedValue(undefined),
            recordShownMedia: vi.fn().mockResolvedValue(0),
          },
        },
      ],
    }).compile();

    service = module.get<RespondStepService>(RespondStepService);
    action = module.get<RespondActionService>(RespondActionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('stores the final content into the context', async () => {
    (action.execute as any).mockResolvedValue({
      content: JSON.stringify({ text: 'Final' }),
      inputTokens: 20,
      outputTokens: 10,
    });

    const ctx = createContext();
    ctx.outputs.intent = {
      template: 'text',
      prompt: 'default',
      tools: [],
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

    await service.execute(ctx);

    expect(action.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        intent: ctx.outputs.intent,
        messages: ctx.request.messages,
        model: ctx.model,
      }),
    );
    expect(ctx.outputs.finalContent).toBe(JSON.stringify({ text: 'Final' }));
    expect(ctx.outputs.inputTokens).toBe(20);
    expect(ctx.outputs.outputTokens).toBe(10);
  });

  it('executes Assistant without tools and preserves request options', async () => {
    (action.execute as any).mockResolvedValue({
      content: 'ASSISTANT_OK',
      inputTokens: 20,
      outputTokens: 10,
    });
    const ctx = createContext();
    ctx.request.keep_alive = '12m';
    ctx.request.options = { num_ctx: 8192 };
    ctx.request.think = 'high';
    ctx.outputs.intent = {
      template: 'text',
      prompt: 'default',
      tools: ['memory-partition-recall'],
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

    await service.executeAssistant(ctx);

    expect(ctx.outputs.intent?.tools).toEqual([]);
    expect(action.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'model',
        keepAlive: '12m',
        numCtx: 8192,
        think: 'high',
      }),
    );
  });

  it('throws when interpret output is missing', async () => {
    const ctx = createContext();
    await expect(service.execute(ctx)).rejects.toThrow(
      'Missing interpret output',
    );
  });
});
