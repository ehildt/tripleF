import type { AiSdkService, InputMessage } from '@triplef/ai-sdk';
import type { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import type { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { ResponseValidatorService } from '../../services/response/response-validator.service.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import type { VisionImageTask } from './image-plan-execution.service.types.js';
import { VisionImageResponseService } from './vision-image-response.service.js';

function createContext(): DomainUnitContext {
  return {
    requestId: 'request-1',
    unitId: 'vision-1',
    domain: 'vision',
    filters: {},
    model: 'vision-model',
    request: {
      model: 'vision-model',
      messages: [
        {
          role: 'user',
          content: 'Describe this',
          images: ['data:image/png;base64,b2xk'],
        },
      ],
      options: { num_ctx: 4096 },
      stream: false,
      keep_alive: '5m',
      think: undefined,
    },
    abortSignal: new AbortController().signal,
    language: 'en',
    getDate: false,
    inputs: [],
    attachments: [],
    documents: [],
    buffers: [],
    processedMeta: [],
    toolResults: [],
  };
}

function createTask(): VisionImageTask {
  return {
    operation: 'describe',
    task: 'Describe this',
    images: [
      {
        url: '/storage/image',
        name: 'image.png',
        hash: 'image-hash',
        mimeType: 'image/png',
      },
    ],
    preprocessing: { resize: true, variants: [] },
  };
}

describe('VisionImageResponseService', () => {
  it('uses fresh image buffers, applies bounded JSON correction, and parses the typed result', async () => {
    const data = {
      category: 'Description',
      title: 'Title',
      subtitle: '',
      sectionContent: '',
      keyFindings: [],
      sources: [],
    };
    const content = JSON.stringify(data);
    const generateChat = vi
      .fn()
      .mockResolvedValueOnce({
        text: '{}',
        usage: { inputTokens: 3, outputTokens: 2 },
      })
      .mockResolvedValueOnce({
        text: content,
        usage: { inputTokens: 5, outputTokens: 4 },
      });
    const responseValidator = {
      validateValidatedResponse: vi
        .fn()
        .mockReturnValueOnce({ valid: false, error: 'Missing title' })
        .mockReturnValueOnce({ valid: true, content }),
      verifyOutputImageUrls: vi.fn(async (value: string) => value),
    } as unknown as ResponseValidatorService;
    const service = new VisionImageResponseService(
      {
        info: vi.fn(),
        warn: vi.fn(),
      } as unknown as CoreLoggerService,
      { generateChat } as unknown as AiSdkService,
      responseValidator,
      {
        getConfig: vi.fn(() => ({ sources: {} })),
      } as unknown as ProviderOverridesService,
    );
    const buffers = [Buffer.from('processed')];

    const result = await service.execute({
      ctx: createContext(),
      task: createTask(),
      buffers,
    });

    expect(generateChat).toHaveBeenCalledTimes(2);
    const firstMessages = generateChat.mock.calls[0][0].messages;
    const imageMessage = firstMessages.find(
      (message: InputMessage) => message.role === 'user' && message.images,
    );
    expect(imageMessage?.images?.[0]).toEqual(new Uint8Array(buffers[0]));
    expect(generateChat.mock.calls[1][0].messages.at(-1).content).toContain(
      'Missing title',
    );
    expect(result).toEqual({
      operation: 'describe',
      result: data,
      content,
      data,
      usage: { inputTokens: 8, outputTokens: 6 },
    });
  });
});
