import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import { SocketIOService } from '@triplef/socketio';
import { describe, expect, it, vi } from 'vitest';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import { RespondActionService } from '../../../actions/respond.action.js';
import { HarnessContext } from '../../context/harness-context.types.js';
import { ShownMediaService } from '../../response/shown-media.service.js';

import { ResponseDataGuardService } from './response/response-data-guard.service.js';
import { ResponseEventService } from './response/response-event.service.js';
import { ResponseFinalizationService } from './response/response-finalization.service.js';
import { ResponseGalleryService } from './response/response-gallery.service.js';
import { ResponseGenerationService } from './response/response-generation.service.js';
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
  let io: SocketIOService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), error: vi.fn() },
        },
        RespondStepService,
        ResponseGalleryService,
        ResponseEventService,
        ResponseGenerationService,
        ResponseDataGuardService,
        ResponseFinalizationService,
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
    io = module.get<SocketIOService>(SocketIOService);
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
    ctx.outputs.inputTokens = 7;
    ctx.outputs.outputTokens = 3;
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
    expect(ctx.outputs.inputTokens).toBe(27);
    expect(ctx.outputs.outputTokens).toBe(13);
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

  it('packages validated Vision output without invoking the response model again', async () => {
    const data = {
      category: 'Description',
      title: 'Title',
      subtitle: '',
      sectionContent: '',
      keyFindings: [],
      sources: [],
    };
    const content = JSON.stringify(data);
    const ctx = createContext();
    ctx.stream = true;
    ctx.event = 'chat';
    ctx.outputs.inputTokens = 7;
    ctx.outputs.outputTokens = 3;
    ctx.outputs.visionContent = content;
    ctx.outputs.visionData = data;
    ctx.outputs.intent = {
      template: 'describe',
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

    expect(action.execute).not.toHaveBeenCalled();
    expect(ctx.outputs.finalContent).toBe(content);
    expect(ctx.outputs.finalData).toEqual(data);
    expect(ctx.outputs.inputTokens).toBe(7);
    expect(ctx.outputs.outputTokens).toBe(3);
    const deltas = vi
      .mocked(io.emit)
      .mock.calls.map(([, envelope]) => envelope as any)
      .filter((envelope) => envelope.type === 'harness:delta');
    expect(deltas).toHaveLength(1);
    expect(deltas[0].data).toMatchObject({
      channel: 'content',
      text: content,
    });
  });

  it('rejects an image task that has no validated Vision output', async () => {
    const ctx = createContext();
    ctx.outputs.intent = {
      template: 'describe',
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

    await expect(service.execute(ctx)).rejects.toThrow(
      'Image response requires a validated Vision unit output',
    );
    expect(action.execute).not.toHaveBeenCalled();
  });

  it('throws when interpret output is missing', async () => {
    const ctx = createContext();
    await expect(service.execute(ctx)).rejects.toThrow(
      'Missing interpret output',
    );
  });
});
