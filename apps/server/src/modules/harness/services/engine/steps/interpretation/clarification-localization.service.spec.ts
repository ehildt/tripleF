import type { AiSdkService } from '@triplef/ai-sdk';
import type { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import { createHarnessContext } from '../test-fixtures/create-harness-context.fixture.js';

import { ClarificationLocalizationService } from './clarification-localization.service.js';

function createServices() {
  const logger = { warn: vi.fn() } as unknown as CoreLoggerService;
  const aiSdkService = {
    generateChat: vi.fn(),
  } as unknown as AiSdkService;
  return {
    service: new ClarificationLocalizationService(logger, aiSdkService),
    aiSdkService,
  };
}

describe('ClarificationLocalizationService', () => {
  it('localizes a clarification question for non-English languages', async () => {
    const { service, aiSdkService } = createServices();
    vi.mocked(aiSdkService.generateChat).mockResolvedValue({
      text: '¿Qué quisiste decir?',
    } as unknown as Awaited<ReturnType<AiSdkService['generateChat']>>);
    const ctx = createHarnessContext({
      request: {
        messages: [{ role: 'user', content: '¿qué?' }],
        options: { num_ctx: 4096 },
        model: 'model',
        keep_alive: '5m',
        stream: false,
        think: false,
      },
    });

    await expect(
      service.localize(ctx, 'What did you mean?', 'es'),
    ).resolves.toBe('¿Qué quisiste decir?');
    expect(aiSdkService.generateChat).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'model',
        abortSignal: ctx.abortSignal,
      }),
    );
  });

  it('keeps the English question when localization fails', async () => {
    const { service, aiSdkService } = createServices();
    vi.mocked(aiSdkService.generateChat).mockRejectedValue(new Error('down'));

    await expect(
      service.localize(createHarnessContext(), 'What did you mean?', 'de'),
    ).resolves.toBe('What did you mean?');
  });

  it('does not invoke the model for English questions', async () => {
    const { service, aiSdkService } = createServices();

    await expect(
      service.localize(createHarnessContext(), 'What did you mean?', 'en'),
    ).resolves.toBe('What did you mean?');
    expect(aiSdkService.generateChat).not.toHaveBeenCalled();
  });
});
