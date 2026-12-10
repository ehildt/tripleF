import type { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import type { DomainPlanRepository } from '../../runs/plan/domain-plan.repository.js';

import type { ClarificationLocalizationService } from './interpretation/clarification-localization.service.js';
import type { ClarificationResolutionService } from './interpretation/clarification-resolution.service.js';
import type { IntentPolicyService } from './interpretation/intent-policy.service.js';
import type { InterpretMemoryContextService } from './interpretation/interpret-memory-context.service.js';
import type { InterpretPassService } from './interpretation/interpret-pass.service.js';
import { createHarnessContext } from './test-fixtures/create-harness-context.fixture.js';
import { createIntentResult as createIntent } from './test-fixtures/create-intent-result.fixture.js';
import { InterpretStepService } from './interpret-step.service.js';

function createServices() {
  const logger = { info: vi.fn() } as unknown as CoreLoggerService;
  const interpretPass = {
    emitStatus: vi.fn(),
    execute: vi.fn(),
  } as unknown as InterpretPassService;
  const memoryContext = {
    resolvePersonaName: vi.fn(),
  } as unknown as InterpretMemoryContextService;
  const clarificationResolution = {
    resolve: vi.fn(),
  } as unknown as ClarificationResolutionService;
  const intentPolicy = {
    apply: vi.fn(),
  } as unknown as IntentPolicyService;
  const clarificationLocalization = {
    localize: vi.fn(),
  } as unknown as ClarificationLocalizationService;
  const runRepository = {
    persistPlan: vi.fn().mockResolvedValue(true),
  } as unknown as DomainPlanRepository;
  vi.mocked(memoryContext.resolvePersonaName).mockResolvedValue('Shinku');
  vi.mocked(clarificationLocalization.localize).mockImplementation(
    async (_ctx, question) => question,
  );
  return {
    service: new InterpretStepService(
      logger,
      interpretPass,
      memoryContext,
      clarificationResolution,
      intentPolicy,
      clarificationLocalization,
      runRepository,
    ),
    interpretPass,
    clarificationResolution,
    intentPolicy,
    clarificationLocalization,
    runRepository,
  };
}

describe('InterpretStepService', () => {
  it('stores the classifier result and continues when no clarification is needed', async () => {
    const { service, interpretPass, clarificationResolution, runRepository } =
      createServices();
    const intent = createIntent();
    vi.mocked(interpretPass.execute).mockResolvedValue({
      intent,
      inputTokens: 10,
      outputTokens: 5,
    });
    const ctx = createHarnessContext();

    await service.execute(ctx);

    expect(ctx.outputs.intent).toBe(intent);
    expect(ctx.outputs.inputTokens).toBe(10);
    expect(ctx.outputs.outputTokens).toBe(5);
    expect(ctx.done).toBe(false);
    expect(interpretPass.execute).toHaveBeenCalledWith(ctx, {
      personaName: 'Shinku',
    });
    expect(clarificationResolution.resolve).not.toHaveBeenCalled();
    expect(runRepository.persistPlan).toHaveBeenCalledWith({
      requestId: 'req-1',
      rootJobId: 'root-1',
      attempt: 1,
      plan: { units: [], dependencies: [], subscriptions: [] },
      interpretation: {
        inputHash: 'a'.repeat(64),
        intent,
        inputTokens: 10,
        outputTokens: 5,
      },
    });
  });

  it('uses a memory-resolved pass and accumulates both passes usage', async () => {
    const { service, interpretPass, clarificationResolution } =
      createServices();
    const firstIntent = createIntent({
      needsClarification: true,
      clarificationQuestion: 'What do you mean?',
    });
    const resolvedIntent = createIntent();
    vi.mocked(interpretPass.execute).mockResolvedValue({
      intent: firstIntent,
      inputTokens: 10,
      outputTokens: 5,
    });
    vi.mocked(clarificationResolution.resolve).mockResolvedValue({
      intent: resolvedIntent,
      inputTokens: 20,
      outputTokens: 7,
    });
    const ctx = createHarnessContext();

    await service.execute(ctx);

    expect(ctx.outputs.intent).toBe(resolvedIntent);
    expect(ctx.outputs.inputTokens).toBe(30);
    expect(ctx.outputs.outputTokens).toBe(12);
    expect(ctx.done).toBe(false);
  });

  it('localizes an unresolved clarification and completes the step', async () => {
    const {
      service,
      interpretPass,
      clarificationResolution,
      intentPolicy,
      clarificationLocalization,
    } = createServices();
    const intent = createIntent({
      language: 'de',
      needsClarification: true,
      clarificationQuestion: 'What did you mean?',
    });
    vi.mocked(interpretPass.execute).mockResolvedValue({ intent });
    vi.mocked(clarificationResolution.resolve).mockResolvedValue(undefined);
    vi.mocked(clarificationLocalization.localize).mockResolvedValue(
      'Was hast du gemeint?',
    );
    const ctx = createHarnessContext();

    await service.execute(ctx);

    expect(intentPolicy.apply).toHaveBeenCalledWith(ctx, intent);
    expect(clarificationLocalization.localize).toHaveBeenCalledWith(
      ctx,
      'What did you mean?',
      'de',
    );
    expect(ctx.outputs.intent?.clarificationQuestion).toBe(
      'Was hast du gemeint?',
    );
    expect(ctx.done).toBe(true);
    expect(ctx.doneReason).toBe('clarification');
  });

  it('preserves an existing clarification when recovery finds no memory probe', async () => {
    const { service, interpretPass, clarificationResolution } =
      createServices();
    const intent = createIntent({
      needsClarification: true,
      clarificationQuestion: 'Please upload the image.',
      language: 'en',
    });
    vi.mocked(interpretPass.execute).mockResolvedValue({ intent });
    vi.mocked(clarificationResolution.resolve).mockResolvedValue(undefined);
    const ctx = createHarnessContext();

    await service.execute(ctx);

    expect(ctx.outputs.intent?.clarificationQuestion).toBe(
      'Please upload the image.',
    );
    expect(ctx.done).toBe(true);
  });
});
