import type { SocketIOService } from '@triplef/socketio';
import { describe, expect, it, vi } from 'vitest';

import type { InterpretActionService } from '../../../../actions/interpret.action.js';
import type { CompiledDomainPlan } from '../../../../helpers/planning/compile-domain-plan.helper.types.js';
import { createHarnessContext } from '../test-fixtures/create-harness-context.fixture.js';
import { createIntentResult } from '../test-fixtures/create-intent-result.fixture.js';

import type { DomainPlanRecordingService } from './domain-plan-recording.service.js';
import { InterpretPassService } from './interpret-pass.service.js';

function createServices() {
  const interpretAction = {
    execute: vi.fn(),
  } as unknown as InterpretActionService;
  const io = { emitTo: vi.fn() } as unknown as SocketIOService;
  const planRecording = {
    record: vi.fn(),
  } as unknown as DomainPlanRecordingService;
  return {
    service: new InterpretPassService(interpretAction, io, planRecording),
    interpretAction,
    io,
    planRecording,
  };
}

describe('InterpretPassService', () => {
  it('forwards classifier context and wires intent, plan, and reasoning callbacks', async () => {
    const { service, interpretAction, io, planRecording } = createServices();
    const intent = createIntentResult();
    const plan: CompiledDomainPlan = {
      units: [],
      dependencies: [],
      subscriptions: [],
    };
    vi.mocked(interpretAction.execute).mockImplementation(async (params) => {
      params.onIntent?.(intent);
      params.onDomainPlan?.(plan);
      await params.onReasoningDelta?.('thinking...');
      return { intent, inputTokens: 10, outputTokens: 5 };
    });
    const ctx = createHarnessContext({
      roomId: 'room-1',
      event: 'event-1',
      sessionId: 'session-1',
    });

    await expect(
      service.execute(ctx, {
        personaName: 'Shinku',
        memoryProbe: 'remembered context',
      }),
    ).resolves.toEqual({ intent, inputTokens: 10, outputTokens: 5 });
    expect(interpretAction.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: 'req-1',
        personaName: 'Shinku',
        memoryProbe: 'remembered context',
      }),
    );
    expect(ctx.outputs.intent).toBe(intent);
    expect(planRecording.record).toHaveBeenCalledWith(ctx, plan);
    expect(io.emitTo).toHaveBeenCalledWith(
      'event-1',
      'room-1',
      expect.objectContaining({
        type: 'harness:delta',
        data: expect.objectContaining({
          channel: 'reasoning',
          text: 'thinking...',
        }),
      }),
    );
  });

  it('emits the interpretation activity status', async () => {
    const { service, io } = createServices();
    const ctx = createHarnessContext({ roomId: 'room-1', event: 'event-1' });

    await service.emitStatus(ctx, 'understanding');

    expect(io.emitTo).toHaveBeenCalledWith(
      'event-1',
      'room-1',
      expect.objectContaining({
        type: 'harness:activity',
        data: expect.objectContaining({ key: 'understanding' }),
      }),
    );
  });
});
