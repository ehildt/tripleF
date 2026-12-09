import type { IntentResult } from '@triplef/agent/schemas';
import type { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import { createHarnessContext } from '../test-fixtures/create-harness-context.fixture.js';
import { createIntentResult } from '../test-fixtures/create-intent-result.fixture.js';

import { ClarificationResolutionService } from './clarification-resolution.service.js';
import type { InterpretMemoryContextService } from './interpret-memory-context.service.js';
import type { InterpretPassService } from './interpret-pass.service.js';

function createServices() {
  const logger = {
    info: vi.fn(),
    warn: vi.fn(),
  } as unknown as CoreLoggerService;
  const memoryContext = {
    createProbe: vi.fn(),
  } as unknown as InterpretMemoryContextService;
  const interpretPass = {
    execute: vi.fn(),
  } as unknown as InterpretPassService;
  return {
    service: new ClarificationResolutionService(
      logger,
      memoryContext,
      interpretPass,
    ),
    logger,
    memoryContext,
    interpretPass,
  };
}

function intent(needsClarification: boolean): IntentResult {
  return createIntentResult({
    needsClarification,
    clarificationQuestion: needsClarification ? 'Which one?' : undefined,
  });
}

describe('ClarificationResolutionService', () => {
  it('returns the resolved second pass and forwards the memory probe', async () => {
    const { service, memoryContext, interpretPass } = createServices();
    const ctx = createHarnessContext({ sessionId: 'sess-1' });
    const firstPass = intent(true);
    const resolved = {
      intent: intent(false),
      inputTokens: 20,
      outputTokens: 7,
    };
    vi.mocked(memoryContext.createProbe).mockResolvedValue({
      section: 'remembered context',
      factHitCount: 1,
    });
    vi.mocked(interpretPass.execute).mockResolvedValue(resolved);

    await expect(service.resolve(ctx, firstPass, 'Shinku')).resolves.toBe(
      resolved,
    );
    expect(interpretPass.execute).toHaveBeenCalledWith(ctx, {
      memoryProbe: 'remembered context',
      personaName: 'Shinku',
    });
  });

  it('keeps the clarification when the second pass remains ambiguous', async () => {
    const { service, memoryContext, interpretPass } = createServices();
    vi.mocked(memoryContext.createProbe).mockResolvedValue({
      section: 'remembered context',
      factHitCount: 0,
    });
    vi.mocked(interpretPass.execute).mockResolvedValue({
      intent: intent(true),
    });

    await expect(
      service.resolve(createHarnessContext(), intent(true)),
    ).resolves.toBeUndefined();
  });

  it('falls back to the first-pass question when the second pass throws', async () => {
    const { service, memoryContext, interpretPass, logger } = createServices();
    vi.mocked(memoryContext.createProbe).mockResolvedValue({
      section: 'remembered context',
      factHitCount: 1,
    });
    vi.mocked(interpretPass.execute).mockRejectedValue(
      new Error('classifier down'),
    );

    await expect(
      service.resolve(createHarnessContext(), intent(true)),
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      'ClarificationResolutionService',
      expect.objectContaining({
        msg: 'Memory-probe reinterpretation failed; keeping clarification',
      }),
    );
  });

  it('does not run another classifier pass without memory evidence', async () => {
    const { service, memoryContext, interpretPass } = createServices();
    vi.mocked(memoryContext.createProbe).mockResolvedValue(undefined);

    await expect(
      service.resolve(createHarnessContext(), intent(true)),
    ).resolves.toBeUndefined();
    expect(interpretPass.execute).not.toHaveBeenCalled();
  });
});
