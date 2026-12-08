import { Test, TestingModule } from '@nestjs/testing';
import { type IntentResult } from '@triplef/agent/schemas';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import { ProviderOverridesService } from '../../provider-overrides/services/provider-overrides.service.js';
import { MediaUrlValidatorService } from '../services/media/media-url-validator.service.js';
import { ResponseValidatorService } from '../services/response/response-validator.service.js';

import { RespondActionService } from './respond.action.js';

function intent(template: IntentResult['template']): IntentResult {
  return {
    template,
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
}

describe('RespondActionService', () => {
  let service: RespondActionService;
  let aiSdkService: AiSdkService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { debug: vi.fn(), info: vi.fn(), warn: vi.fn() },
        },
        RespondActionService,
        ResponseValidatorService,
        {
          provide: ProviderOverridesService,
          useValue: {
            getConfig: vi.fn().mockReturnValue({
              sources: { preferred: [], blocked: [] },
            }),
          },
        },
        {
          provide: AiSdkService,
          useValue: {
            generateChat: vi.fn().mockImplementation(({ model }: any) => {
              // Return a valid structured JSON when mocked with a template marker.
              if (model === 'article-model') {
                return Promise.resolve({
                  text: JSON.stringify({
                    layout: 'classic',
                    category: 'Research',
                    title: 'Title',
                    subtitle: '',
                    author: '',
                    publishDate: '',
                    readTime: '',
                    heroImageUrl: '',
                    heroImageAlt: '',
                    heroCaption: '',
                    heroVideoUrl: '',
                    heroVideoCaption: '',
                    summary: 'Summary',
                    sectionTitle: '',
                    sectionContent: '',
                    quote: '',
                    galleryTitle: '',
                    galleryItems: [],
                    videoGalleryTitle: '',
                    videoGalleryItems: [],
                    cardsTitle: '',
                    cards: [],
                    keyFindings: [],
                    sources: [],
                    conclusion: '',
                  }),
                  usage: { inputTokens: 10, outputTokens: 5 },
                });
              }
              if (model === 'describe-model') {
                return Promise.resolve({
                  text: JSON.stringify({
                    category: 'Description',
                    title: 'Title',
                    subtitle: '',
                    sectionContent: '',
                    keyFindings: [],
                    sources: [],
                  }),
                  usage: { inputTokens: 10, outputTokens: 5 },
                });
              }
              if (model === 'compare-model') {
                return Promise.resolve({
                  text: JSON.stringify({
                    category: 'Comparison',
                    title: 'Title',
                    subtitle: '',
                    sectionContent: '',
                    keyFindings: [],
                    sources: [],
                  }),
                  usage: { inputTokens: 10, outputTokens: 5 },
                });
              }
              if (model === 'ocr-model') {
                return Promise.resolve({
                  text: JSON.stringify({
                    category: 'Document',
                    title: 'Title',
                    subtitle: '',
                    sectionContent: '',
                    keyFindings: [],
                  }),
                  usage: { inputTokens: 10, outputTokens: 5 },
                });
              }
              if (model === 'news-model') {
                return Promise.resolve({
                  text: JSON.stringify({
                    layout: 'classic',
                    category: 'News',
                    headline: 'Headline',
                    deck: '',
                    lead: 'Lead',
                    sectionTitle: '',
                    sectionContent: '',
                    heroImageUrl: '',
                    heroImageAlt: '',
                    heroCaption: '',
                    heroVideoUrl: '',
                    heroVideoCaption: '',
                    videoGalleryItems: [],
                    keyFindings: [],
                    sources: [],
                    relatedStories: [],
                    dateline: '',
                    byline: '',
                    publishDate: '',
                    readTime: '',
                  }),
                  usage: { inputTokens: 10, outputTokens: 5 },
                });
              }
              return Promise.resolve({
                text: JSON.stringify({ text: 'Hello world' }),
                usage: { inputTokens: 10, outputTokens: 5 },
              });
            }),
            streamChat: vi.fn().mockResolvedValue({
              stream: (async function* () {
                yield {
                  type: 'text-delta',
                  text: JSON.stringify({ text: 'Hello world' }),
                };
                yield {
                  type: 'finish',
                  usage: { inputTokens: 10, outputTokens: 5 },
                };
              })(),
            }),
          },
        },
        {
          provide: MediaUrlValidatorService,
          useValue: {
            validateUrls: vi
              .fn()
              .mockImplementation(async (urls: string[]) =>
                urls.map((url) => ({ url, kind: 'unknown' })),
              ),
          },
        },
      ],
    }).compile();

    service = module.get<RespondActionService>(RespondActionService);
    aiSdkService = module.get<AiSdkService>(AiSdkService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns generated JSON content for the text template', async () => {
    const result = await service.execute({
      requestId: 'req-1',
      intent: intent('text'),
      messages: [{ role: 'user', content: 'hi' }],
      model: 'model',
    });

    expect(result.content).toBe(JSON.stringify({ text: 'Hello world' }));
  });

  it('returns generated JSON content for structured templates', async () => {
    const articleResult = await service.execute({
      requestId: 'req-1',
      intent: intent('article'),
      messages: [{ role: 'user', content: 'hi' }],
      model: 'article-model',
    });

    expect(articleResult.content).toContain('"category"');
  });

  it('validates describe template JSON against its schema', async () => {
    const result = await service.execute({
      requestId: 'req-1',
      intent: intent('describe'),
      messages: [{ role: 'user', content: 'describe this' }],
      model: 'describe-model',
    });

    expect(result.content).toContain('"category"');
  });

  it('validates compare template JSON against its schema', async () => {
    const result = await service.execute({
      requestId: 'req-1',
      intent: intent('compare'),
      messages: [{ role: 'user', content: 'compare these' }],
      model: 'compare-model',
    });

    expect(result.content).toContain('"category"');
  });

  it('validates ocr template JSON against its schema', async () => {
    const result = await service.execute({
      requestId: 'req-1',
      intent: intent('ocr'),
      messages: [{ role: 'user', content: 'ocr this' }],
      model: 'ocr-model',
    });

    expect(result.content).toContain('"category"');
  });

  it('validates news template JSON against its schema', async () => {
    const result = await service.execute({
      requestId: 'req-1',
      intent: intent('news'),
      messages: [{ role: 'user', content: 'latest news' }],
      model: 'news-model',
    });

    expect(result.content).toContain('"headline"');
  });

  it('forwards the selected model and supported provider options', async () => {
    (aiSdkService.generateChat as any).mockResolvedValue({
      text: 'ASSISTANT_OK',
      usage: { inputTokens: 10, outputTokens: 5 },
    });

    await service.execute({
      requestId: 'req-options',
      intent: intent('text'),
      messages: [{ role: 'user', content: 'Respond' }],
      model: 'assistant-model',
      keepAlive: '12m',
      numCtx: 8192,
      think: 'high',
    });

    expect(aiSdkService.generateChat).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'assistant-model',
        providerOptions: {
          ollama: { think: true, options: { num_ctx: 8192 } },
        },
      }),
    );
  });

  it('normalizes malformed array entries instead of retrying', async () => {
    (aiSdkService.generateChat as any).mockResolvedValue({
      text: JSON.stringify({
        category: 'Description',
        title: 'Title',
        subtitle: '',
        sectionContent: 'Description text',
        keyFindings: ['first finding', 'second finding'],
        sources: ['https://example.com'],
      }),
      usage: { inputTokens: 10, outputTokens: 5 },
    });

    const result = await service.execute({
      requestId: 'req-1',
      intent: intent('describe'),
      messages: [{ role: 'user', content: 'describe this' }],
      model: 'model',
    });

    expect(result.content).toContain(
      '"keyFindings":[{"text":"first finding"},{"text":"second finding"}]',
    );
    expect(result.content).toContain(
      '"sources":[{"url":"https://example.com"}]',
    );
    expect(aiSdkService.generateChat).toHaveBeenCalledTimes(1);
  });

  it('does not retry when the model uses single-quoted JSON', async () => {
    (aiSdkService.generateChat as any).mockResolvedValue({
      text: "{ 'category': 'Description', 'title': 'Title', 'subtitle': '', 'sectionContent': '', 'keyFindings': [], 'sources': [] }",
      usage: { inputTokens: 10, outputTokens: 5 },
    });

    const result = await service.execute({
      requestId: 'req-1',
      intent: intent('describe'),
      messages: [{ role: 'user', content: 'describe this' }],
      model: 'model',
    });

    expect(aiSdkService.generateChat).toHaveBeenCalledTimes(1);
    expect(result.content).toContain('"category":"Description"');
  });

  it('retries structured generation until JSON is valid', async () => {
    let calls = 0;
    (aiSdkService.generateChat as any).mockImplementation(() => {
      calls++;
      if (calls === 1) {
        return Promise.resolve({
          text: '{ invalid json',
          usage: { inputTokens: 10, outputTokens: 5 },
        });
      }
      return Promise.resolve({
        text: JSON.stringify({
          layout: 'classic',
          category: 'Research',
          title: 'Title',
          subtitle: '',
          author: '',
          publishDate: '',
          readTime: '',
          heroImageUrl: '',
          heroImageAlt: '',
          heroCaption: '',
          heroVideoUrl: '',
          heroVideoCaption: '',
          summary: 'Summary',
          sectionTitle: '',
          sectionContent: '',
          quote: '',
          galleryTitle: '',
          galleryItems: [],
          videoGalleryTitle: '',
          videoGalleryItems: [],
          cardsTitle: '',
          cards: [],
          keyFindings: [],
          sources: [],
          conclusion: '',
        }),
        usage: { inputTokens: 10, outputTokens: 5 },
      });
    });

    const result = await service.execute({
      requestId: 'req-1',
      intent: intent('article'),
      messages: [{ role: 'user', content: 'hi' }],
      model: 'model',
    });

    expect(calls).toBe(2);
    expect(result.content).toContain('"category"');
  });

  it('throws when structured JSON cannot be validated after retries', async () => {
    (aiSdkService.generateChat as any).mockResolvedValue({
      text: '{ invalid json',
      usage: { inputTokens: 10, outputTokens: 5 },
    });

    await expect(
      service.execute({
        requestId: 'req-1',
        intent: intent('article'),
        messages: [{ role: 'user', content: 'hi' }],
        model: 'model',
      }),
    ).rejects.toThrow('Failed to produce valid JSON');
  });

  it('keeps conversation history for text tasks', async () => {
    await service.execute({
      requestId: 'req-1',
      intent: intent('text'),
      messages: [
        { role: 'user', content: 'hello' },
        { role: 'assistant', content: 'hi there' },
        { role: 'user', content: 'how are you?' },
      ],
      model: 'model',
    });

    const messages = (aiSdkService.generateChat as any).mock.calls[0][0]
      .messages;
    expect(messages.filter((m: any) => m.role === 'user')).toHaveLength(2);
    expect(messages.some((m: any) => m.role === 'assistant')).toBe(true);
  });

  it('uses only the latest image-carrying user message for image tasks', async () => {
    const imageBuffer = Buffer.from('image');
    await service.execute({
      requestId: 'req-1',
      intent: intent('describe'),
      messages: [
        { role: 'user', content: 'hello' },
        { role: 'assistant', content: 'hi there' },
        {
          role: 'user',
          content: 'describe this',
          images: [imageBuffer],
        },
      ],
      model: 'describe-model',
    });

    const messages = (aiSdkService.generateChat as any).mock.calls[0][0]
      .messages;
    const userMessages = messages.filter((m: any) => m.role === 'user');
    expect(userMessages).toHaveLength(1);
    expect(userMessages[0].content).toBe('describe this');
    expect(userMessages[0].images).toEqual([imageBuffer]);
    expect(messages.some((m: any) => m.role === 'system')).toBe(true);
    expect(messages.some((m: any) => m.role === 'assistant')).toBe(false);
  });
});
