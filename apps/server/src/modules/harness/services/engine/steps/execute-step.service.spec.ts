import { Test } from '@nestjs/testing';
import type { IntentResult } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import type { HarnessContext } from '../../context/harness-context.types.js';
import { DomainExecutionEventService } from '../../execution/domain-execution-event.service.js';
import { ExecuteWorkflowService } from '../../execution/execute-workflow.service.js';

import { ExecuteStepService } from './execute-step.service.js';

function createIntent(tools: IntentResult['tools'] = []): IntentResult {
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

function createContext(): HarnessContext {
  return {
    requestId: 'req-1',
    activeDomains: [],
    filters: {},
    model: 'model',
    request: {
      messages: [],
      options: { num_ctx: 4096 },
      stream: false,
      model: 'model',
      keep_alive: '5m',
      think: undefined,
    },
    processedMeta: [],
    buffers: [],
    documentOriginals: [],
    visionTasks: [],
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
      domainEvents: [],
    },
    done: false,
  };
}

describe('ExecuteStepService', () => {
  async function createService() {
    const module = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), error: vi.fn() },
        },
        ExecuteStepService,
        {
          provide: ExecuteWorkflowService,
          useValue: { execute: vi.fn() },
        },
        {
          provide: DomainExecutionEventService,
          useValue: {
            emitStatus: vi.fn(),
            emitObsidianWorkingNote: vi.fn(),
            emitObsidianConversationFolder: vi.fn(),
          },
        },
      ],
    }).compile();
    return {
      service: module.get(ExecuteStepService),
      workflow: module.get(ExecuteWorkflowService),
      events: module.get(DomainExecutionEventService),
    };
  }

  it('dispatches validated intent and updates context with workflow output', async () => {
    const { service, workflow, events } = await createService();
    vi.mocked(workflow.execute).mockResolvedValue({
      status: 'completed',
      result: {
        buffers: [Buffer.from('processed')],
        processedMeta: [{ name: 'test.png', type: 'image/png', hash: 'abc' }],
        toolResults: [{ toolName: 'webSearch', result: { x: 1 } }],
        domainResults: [],
        domainEvents: [],
        inputTokens: 20,
        outputTokens: 10,
      },
    });
    const ctx = createContext();
    const intent = createIntent();
    ctx.outputs.intent = intent;

    await service.execute(ctx);

    expect(workflow.execute).toHaveBeenCalledWith({ ctx });
    expect(ctx.buffers).toEqual([Buffer.from('processed')]);
    expect(ctx.processedMeta).toEqual([
      { name: 'test.png', type: 'image/png', hash: 'abc' },
    ]);
    expect(ctx.outputs.toolResults).toEqual([
      { toolName: 'webSearch', result: { x: 1 } },
    ]);
    expect(ctx.outputs.inputTokens).toBe(20);
    expect(ctx.outputs.outputTokens).toBe(10);
    expect(events.emitStatus).not.toHaveBeenCalled();
  });

  it('marks the execute phase for BullMQ suspension without finalizing the request', async () => {
    const { service, workflow, events } = await createService();
    vi.mocked(workflow.execute).mockResolvedValue({ status: 'waiting' });
    const ctx = createContext();
    ctx.outputs.intent = createIntent();
    ctx.outputs.selectedPlan = [
      {
        id: 'research-1',
        domain: 'research',
        task: 'Find current sources',
        dependsOn: [],
        required: true,
        activation: 'classifier',
      },
    ];

    await service.execute(ctx);

    expect(ctx.suspension).toBe('domain-children');
    expect(ctx.done).toBe(true);
    expect(ctx.doneReason).toBeUndefined();
    expect(events.emitStatus).toHaveBeenCalledWith(
      ctx,
      'activity.choosingAction',
    );
    expect(workflow.execute).toHaveBeenCalledWith({ ctx });
  });

  it('emits a newly established Obsidian conversation folder once', async () => {
    const { service, workflow, events } = await createService();
    vi.mocked(workflow.execute).mockResolvedValue({
      status: 'completed',
      result: {
        buffers: [],
        processedMeta: [],
        toolResults: [],
        domainResults: [],
        domainEvents: [],
        obsidianConversationFolder:
          'tripleF/Space Roguelike - conversation-123',
      },
    });
    const ctx = createContext();
    ctx.filters.conversationId = 'conversation-123';
    ctx.event = 'chat';
    ctx.outputs.intent = createIntent();

    await service.execute(ctx);

    expect(events.emitObsidianConversationFolder).toHaveBeenCalledWith(
      ctx,
      'tripleF/Space Roguelike - conversation-123',
    );
    expect(events.emitObsidianConversationFolder).toHaveBeenCalledTimes(1);
  });

  it('throws when interpret output is missing', async () => {
    const { service, workflow } = await createService();
    const ctx = createContext();

    await expect(service.execute(ctx)).rejects.toThrow(
      'Missing interpret output',
    );
    expect(workflow.execute).not.toHaveBeenCalled();
  });
});
