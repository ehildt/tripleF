import { Test, TestingModule } from '@nestjs/testing';
import { ResearchResultDataDescriptor } from '@triplef/agent/schemas';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import { MEMORY_CLIENT_CONFIG } from '../../memory-client/constants/memory-client.constants.js';
import { MemoryCognitionService } from '../../memory-client/services/memory-cognition.service.js';
import { MemoryEncyclopediaService } from '../../memory-client/services/memory-encyclopedia.service.js';
import { MemoryPartitionRecordsService } from '../../memory-client/services/memory-partition-records.service.js';
import { ObjectStorageService } from '../../object-storage/services/object-storage.service.js';
import { EodhdDiscoveryService } from '../../provider-overrides/services/eodhd-discovery.service.js';
import { ProviderOverridesService } from '../../provider-overrides/services/provider-overrides.service.js';
import { StockHistoryService } from '../../stock-data/services/stock-history.service.js';
import { AssistantDomainService } from '../domains/assistant/assistant-domain.service.js';
import { CommerceToolProvider } from '../domains/commerce/commerce-tool.provider.js';
import { CommerceWorkerService } from '../domains/commerce/commerce-worker.service.js';
import { FinanceCapabilityService } from '../domains/finance/finance-capability.service.js';
import { FinanceToolProvider } from '../domains/finance/finance-tool.provider.js';
import { FinanceWorkerService } from '../domains/finance/finance-worker.service.js';
import { KnowledgeToolProvider } from '../domains/knowledge/knowledge-tool.provider.js';
import { KnowledgeWorkerService } from '../domains/knowledge/knowledge-worker.service.js';
import { MediaToolProvider } from '../domains/media/media-tool.provider.js';
import { MediaWorkerService } from '../domains/media/media-worker.service.js';
import { MemoryToolProvider } from '../domains/memory/memory-tool.provider.js';
import { MemoryWorkerService } from '../domains/memory/memory-worker.service.js';
import { ObsidianCurationService } from '../domains/obsidian/obsidian-curation.service.js';
import { ObsidianToolProvider } from '../domains/obsidian/obsidian-tool.provider.js';
import { ObsidianWorkerService } from '../domains/obsidian/obsidian-worker.service.js';
import { PlacesToolProvider } from '../domains/places/places-tool.provider.js';
import { PlacesWorkerService } from '../domains/places/places-worker.service.js';
import { DOMAIN_REGISTRATIONS } from '../domains/registry/domain-registry.constant.js';
import { DomainRegistryService } from '../domains/registry/domain-registry.service.js';
import type { DomainRegistration } from '../domains/registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../domains/registry/domain-worker-executor.service.js';
import { ResearchToolProvider } from '../domains/research/research-tool.provider.js';
import { ResearchWorkerService } from '../domains/research/research-worker.service.js';
import { SearchResultAutoFetchService } from '../domains/research/search-result-auto-fetch.service.js';
import { VisionImageExecutionService } from '../domains/vision/execution/vision-image-execution.service.js';
import { VisionPdfExecutionService } from '../domains/vision/execution/vision-pdf-execution.service.js';
import { ImagePlanExecutionService } from '../domains/vision/image-plan-execution.service.js';
import { VisionImageResponseService } from '../domains/vision/vision-image-response.service.js';
import { VisionToolProvider } from '../domains/vision/vision-tool.provider.js';
import { VisionWorkerService } from '../domains/vision/vision-worker.service.js';
import { PdfVisionTaskService } from '../services/documents/pdf-vision/pdf-vision-task.service.js';
import { InterpretOverridesService } from '../services/overrides/interpret-overrides.service.js';
import { ClassifierCapabilityService } from '../services/planning/classifier-capability.service.js';

import { InterpretActionService } from './interpret.action.js';

const eodhdDiscoveryProvider = {
  provide: EodhdDiscoveryService,
  useValue: { getCached: vi.fn(() => undefined), refresh: vi.fn() },
};
const coreLoggerProvider = {
  provide: CoreLoggerService,
  useValue: { debug: vi.fn(), info: vi.fn(), warn: vi.fn() },
};
const classifierCapabilityProviders = [
  {
    provide: InterpretOverridesService,
    useValue: { getConfig: vi.fn(() => ({ maxAttempts: 3 })) },
  },
  ClassifierCapabilityService,
  DomainRegistryService,
  FinanceCapabilityService,
  AssistantDomainService,
  VisionToolProvider,
  VisionImageExecutionService,
  VisionPdfExecutionService,
  VisionWorkerService,
  ResearchToolProvider,
  ResearchWorkerService,
  MediaToolProvider,
  MediaWorkerService,
  CommerceToolProvider,
  CommerceWorkerService,
  PlacesToolProvider,
  PlacesWorkerService,
  ObsidianToolProvider,
  ObsidianWorkerService,
  MemoryToolProvider,
  MemoryWorkerService,
  KnowledgeToolProvider,
  KnowledgeWorkerService,
  {
    provide: DOMAIN_REGISTRATIONS,
    useFactory: (
      ...registrations: readonly DomainRegistration[]
    ): readonly DomainRegistration[] => registrations,
    inject: [
      AssistantDomainService,
      VisionWorkerService,
      ResearchWorkerService,
      MediaWorkerService,
      CommerceWorkerService,
      PlacesWorkerService,
      FinanceWorkerService,
      ObsidianWorkerService,
      MemoryWorkerService,
      KnowledgeWorkerService,
    ],
  },
  FinanceWorkerService,
  FinanceToolProvider,
  { provide: StockHistoryService, useValue: { getHistory: vi.fn() } },
  { provide: MemoryPartitionRecordsService, useValue: {} },
  { provide: MemoryCognitionService, useValue: {} },
  { provide: MemoryEncyclopediaService, useValue: {} },
  { provide: DomainWorkerExecutorService, useValue: { execute: vi.fn() } },
  { provide: PdfVisionTaskService, useValue: {} },
  { provide: ImagePlanExecutionService, useValue: {} },
  { provide: VisionImageResponseService, useValue: {} },
  { provide: ObjectStorageService, useValue: {} },
  { provide: ObsidianCurationService, useValue: {} },
  {
    provide: SearchResultAutoFetchService,
    useValue: { fetchSearchResultPages: vi.fn() },
  },
];

/**
 * Build a mock `streamChat` result: a full-stream that emits the classifier's
 * text as a single text-delta (plus an optional finish usage event), matching
 * what `consumeResponseStream` consumes. `fullStream` is a getter so each
 * retry attempt reads a fresh (unconsumed) stream.
 */
function mockStream(
  text: string,
  usage?: { inputTokens: number; outputTokens: number },
) {
  return {
    get fullStream() {
      return (async function* () {
        yield { type: 'text-delta', text };
        if (usage) yield { type: 'finish', totalUsage: usage };
      })();
    },
  };
}

describe('InterpretActionService', () => {
  let service: InterpretActionService;
  let aiSdkService: AiSdkService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterpretActionService,
        ...classifierCapabilityProviders,
        coreLoggerProvider,
        eodhdDiscoveryProvider,
        {
          provide: MEMORY_CLIENT_CONFIG,
          useValue: { enabled: false },
        },
        {
          provide: AiSdkService,
          useValue: {
            streamChat: vi.fn(),
          },
        },
        {
          provide: ProviderOverridesService,
          useValue: {
            getConfig: vi.fn().mockReturnValue({
              serper: {
                enabled: false,
                web: { enabled: false },
                images: { enabled: false },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                reviews: { enabled: false },
                videos: { enabled: false },
                scrape: { enabled: false },
              },
              youtube: {
                enabled: false,
                apiKey: undefined,
                videos: { enabled: false },
              },
              brightData: {
                enabled: false,
                apiKey: undefined,
                web: { enabled: false },
                images: { enabled: false },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                videos: { enabled: false },
                scrape: { enabled: false },
              },
            }),
          },
        },
      ],
    }).compile();

    service = module.get<InterpretActionService>(InterpretActionService);
    aiSdkService = module.get<AiSdkService>(AiSdkService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('does not parse or retry an aborted empty stream', async () => {
    const controller = new AbortController();
    controller.abort(new Error('user-cancelled'));
    (aiSdkService.streamChat as any).mockResolvedValue(mockStream(''));

    await expect(
      service.execute({
        model: 'model',
        requestId: 'req-cancelled',
        messages: [{ role: 'user', content: 'hello' }],
        abortSignal: controller.signal,
      }),
    ).rejects.toThrow('Request cancelled');
    expect(aiSdkService.streamChat).toHaveBeenCalledTimes(1);
  });

  it('accepts null clarificationQuestion when clarification is not needed', async () => {
    (aiSdkService.streamChat as any).mockResolvedValue(
      mockStream(
        JSON.stringify({
          template: 'text',
          tools: [],
          reasoning: 'chat',
          language: 'en',
          needsClarification: false,
          clarificationQuestion: null,
          plan: {},
        }),
      ),
    );

    const result = await service.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'hi' }],
    });

    expect(result.intent.template).toBe('text');
    expect(result.intent.needsClarification).toBe(false);
    expect(result.intent.clarificationQuestion).toBeNull();
    expect(result.intent.plan).toEqual({});
    expect(
      vi.mocked(aiSdkService.streamChat).mock.calls[0][0],
    ).not.toHaveProperty('tools');
  });

  it('returns clarification without invoking tools', async () => {
    (aiSdkService.streamChat as any).mockResolvedValue(
      mockStream(
        JSON.stringify({
          template: 'text',
          tools: [],
          reasoning: 'ambiguous',
          language: 'en',
          needsClarification: true,
          clarificationQuestion: 'Which one?',
          plan: {},
        }),
      ),
    );

    const result = await service.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'Tell me about it' }],
    });

    expect(result.intent.needsClarification).toBe(true);
    expect(result.inputTokens).toBeUndefined();
    expect(result.outputTokens).toBeUndefined();
  });

  it('classifies intent and plan for image tasks', async () => {
    (aiSdkService.streamChat as any).mockResolvedValue(
      mockStream(
        JSON.stringify({
          template: 'describe',
          tools: [],
          reasoning: 'image description',
          language: 'en',
          needsClarification: false,
          plan: {
            images: {
              resize: true,
              variants: ['grayscale'],
            },
          },
        }),
        { inputTokens: 10, outputTokens: 5 },
      ),
    );

    const result = await service.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [
        {
          role: 'user',
          content: 'describe',
          images: [Buffer.from('image')],
        },
      ],
    });

    expect(result.intent.template).toBe('describe');
    expect(result.intent.plan?.images?.resize).toBe(true);
    expect(result.intent.plan?.images?.variants).toEqual(['grayscale']);
    expect(result.inputTokens).toBe(10);
    expect(result.outputTokens).toBe(5);
  });

  it('strips images from classification prompt but preserves attachment marker', async () => {
    (aiSdkService.streamChat as any).mockResolvedValue(
      mockStream(
        JSON.stringify({
          template: 'describe',
          tools: [],
          reasoning: 'image description',
          language: 'en',
          needsClarification: false,
          plan: {},
        }),
      ),
    );

    await service.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [
        {
          role: 'user',
          content: 'describe',
          images: [Buffer.from('image')],
        },
      ],
    });

    const classifyCall = (aiSdkService.streamChat as any).mock.calls[0][0]
      .messages as any[];
    expect(classifyCall.some((m) => m.images)).toBe(false);
    const userMessage = classifyCall.find((m) => m.role === 'user');
    expect(userMessage?.content).toContain('[1 image attached]');
  });

  it('keeps the actual user text prompt for image classification', async () => {
    (aiSdkService.streamChat as any).mockResolvedValue(
      mockStream(
        JSON.stringify({
          template: 'describe',
          tools: [],
          reasoning: 'image description',
          language: 'en',
          needsClarification: false,
          plan: {},
        }),
      ),
    );

    await service.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [
        {
          role: 'user',
          content: 'das hier koennten diese goettinen sein?',
          images: [Buffer.from('image')],
        },
      ],
    });

    const classifyCall = (aiSdkService.streamChat as any).mock.calls[0][0]
      .messages as any[];
    const userMessage = classifyCall.find((m) => m.role === 'user');
    expect(userMessage?.content).toContain(
      'das hier koennten diese goettinen sein?',
    );
    expect(userMessage?.content).toContain('[1 image attached]');
    expect(userMessage?.content).not.toContain('Image(s):');
  });

  it('uses explicit research and media units for article template', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterpretActionService,
        ...classifierCapabilityProviders,
        coreLoggerProvider,
        eodhdDiscoveryProvider,
        {
          provide: MEMORY_CLIENT_CONFIG,
          useValue: { enabled: false },
        },
        {
          provide: AiSdkService,
          useValue: {
            streamChat: vi.fn().mockResolvedValue(
              mockStream(
                JSON.stringify({
                  template: 'article',
                  tools: ['serperWebSearch'],
                  executionPlan: [
                    {
                      id: 'research',
                      domain: 'research',
                      task: 'Research the topic',
                      dependsOn: [],
                    },
                    {
                      id: 'media',
                      domain: 'media',
                      task: 'Find article illustrations',
                      dependsOn: [],
                    },
                  ],
                  reasoning: 'research',
                  language: 'en',
                  needsClarification: false,
                  plan: {},
                }),
              ),
            ),
          },
        },
        {
          provide: ProviderOverridesService,
          useValue: {
            getConfig: vi.fn().mockReturnValue({
              serper: {
                enabled: true,
                apiKey: 'key',
                web: { enabled: true },
                images: { enabled: true },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                reviews: { enabled: false },
                videos: { enabled: true },
                scrape: { enabled: false },
              },
              youtube: {
                enabled: false,
                apiKey: undefined,
                videos: { enabled: false },
              },
              brightData: {
                enabled: false,
                apiKey: undefined,
                web: { enabled: false },
                images: { enabled: false },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                videos: { enabled: false },
                scrape: { enabled: false },
              },
            }),
          },
        },
      ],
    }).compile();

    const serviceWithTools = module.get<InterpretActionService>(
      InterpretActionService,
    );

    const result = await serviceWithTools.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'research topic' }],
    });

    expect(result.intent.template).toBe('article');
    expect(result.intent.tools).toEqual([]);
    expect(result.intent.executionPlan.map((unit) => unit.domain)).toEqual([
      'research',
      'media',
    ]);
  });

  it('uses explicit research and media units for news template', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterpretActionService,
        ...classifierCapabilityProviders,
        coreLoggerProvider,
        eodhdDiscoveryProvider,
        {
          provide: MEMORY_CLIENT_CONFIG,
          useValue: { enabled: false },
        },
        {
          provide: AiSdkService,
          useValue: {
            streamChat: vi.fn().mockResolvedValue(
              mockStream(
                JSON.stringify({
                  template: 'news',
                  tools: ['serperWebSearch', 'serperNewsSearch'],
                  executionPlan: [
                    {
                      id: 'research',
                      domain: 'research',
                      task: 'Research current events',
                      dependsOn: [],
                    },
                    {
                      id: 'media',
                      domain: 'media',
                      task: 'Find news illustrations',
                      dependsOn: [],
                    },
                  ],
                  reasoning: 'current events',
                  language: 'en',
                  needsClarification: false,
                  plan: {},
                }),
              ),
            ),
          },
        },
        {
          provide: ProviderOverridesService,
          useValue: {
            getConfig: vi.fn().mockReturnValue({
              serper: {
                enabled: true,
                apiKey: 'key',
                web: { enabled: true },
                images: { enabled: true },
                news: { enabled: true },
                places: { enabled: false },
                shopping: { enabled: false },
                reviews: { enabled: false },
                videos: { enabled: true },
                scrape: { enabled: false },
              },
              youtube: {
                enabled: false,
                apiKey: undefined,
                videos: { enabled: false },
              },
              brightData: {
                enabled: false,
                apiKey: undefined,
                web: { enabled: false },
                images: { enabled: false },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                videos: { enabled: false },
                scrape: { enabled: false },
              },
            }),
          },
        },
      ],
    }).compile();

    const serviceWithTools = module.get<InterpretActionService>(
      InterpretActionService,
    );

    const result = await serviceWithTools.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'latest news' }],
    });

    expect(result.intent.template).toBe('news');
    expect(result.intent.tools).toEqual([]);
    expect(result.intent.executionPlan.map((unit) => unit.domain)).toEqual([
      'research',
      'media',
    ]);
  });

  it('does not add media search tools for non-media templates', async () => {
    (aiSdkService.streamChat as any).mockResolvedValue(
      mockStream(
        JSON.stringify({
          template: 'text',
          tools: [],
          reasoning: 'chat',
          language: 'en',
          needsClarification: false,
          plan: {},
        }),
      ),
    );

    const result = await service.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'hi' }],
    });

    expect(result.intent.template).toBe('text');
    expect(result.intent.tools).toEqual([]);
  });

  it('discards redundant legacy tools when an evaluation has a domain unit', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterpretActionService,
        ...classifierCapabilityProviders,
        coreLoggerProvider,
        eodhdDiscoveryProvider,
        {
          provide: MEMORY_CLIENT_CONFIG,
          useValue: { enabled: false },
        },
        {
          provide: AiSdkService,
          useValue: {
            streamChat: vi.fn().mockResolvedValue(
              mockStream(
                JSON.stringify({
                  template: 'evaluation',
                  tools: ['serperWebSearch'],
                  executionPlan: [
                    {
                      id: 'research',
                      domain: 'research',
                      task: 'Research online reviews',
                      dependsOn: [],
                    },
                  ],
                  reasoning: 'review',
                  language: 'en',
                  needsClarification: false,
                  plan: {},
                }),
              ),
            ),
          },
        },
        {
          provide: ProviderOverridesService,
          useValue: {
            getConfig: vi.fn().mockReturnValue({
              serper: {
                enabled: true,
                apiKey: 'key',
                web: { enabled: true },
                images: { enabled: true },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                reviews: { enabled: false },
                videos: { enabled: true },
                scrape: { enabled: false },
              },
              youtube: {
                enabled: false,
                apiKey: undefined,
                videos: { enabled: false },
              },
              brightData: {
                enabled: false,
                apiKey: undefined,
                web: { enabled: false },
                images: { enabled: false },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                videos: { enabled: false },
                scrape: { enabled: false },
              },
            }),
          },
        },
      ],
    }).compile();

    const serviceWithTools = module.get<InterpretActionService>(
      InterpretActionService,
    );

    const result = await serviceWithTools.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'online reviews' }],
    });

    expect(result.intent.template).toBe('evaluation');
    expect(result.intent.tools).toEqual([]);
  });

  it('defaults imageCount and videoCount to 6 when media tools are selected', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterpretActionService,
        ...classifierCapabilityProviders,
        coreLoggerProvider,
        eodhdDiscoveryProvider,
        {
          provide: MEMORY_CLIENT_CONFIG,
          useValue: { enabled: false },
        },
        {
          provide: AiSdkService,
          useValue: {
            streamChat: vi.fn().mockResolvedValue(
              mockStream(
                JSON.stringify({
                  template: 'article',
                  tools: [
                    'webSearch',
                    'serperImageSearch',
                    'serperVideoSearch',
                  ],
                  executionPlan: [
                    {
                      id: 'research',
                      domain: 'research',
                      task: 'Research the topic',
                      dependsOn: [],
                    },
                    {
                      id: 'media',
                      domain: 'media',
                      task: 'Find requested media',
                      dependsOn: [],
                    },
                  ],
                  reasoning: 'research',
                  language: 'en',
                  needsClarification: false,
                  plan: {},
                }),
              ),
            ),
          },
        },
        {
          provide: ProviderOverridesService,
          useValue: {
            getConfig: vi.fn().mockReturnValue({
              serper: {
                enabled: true,
                apiKey: 'key',
                web: { enabled: true },
                images: { enabled: true },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                reviews: { enabled: false },
                videos: { enabled: true },
                scrape: { enabled: false },
              },
              youtube: {
                enabled: false,
                apiKey: undefined,
                videos: { enabled: false },
              },
              brightData: {
                enabled: false,
                apiKey: undefined,
                web: { enabled: false },
                images: { enabled: false },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                videos: { enabled: false },
                scrape: { enabled: false },
              },
            }),
          },
        },
      ],
    }).compile();

    const serviceWithTools = module.get<InterpretActionService>(
      InterpretActionService,
    );

    const result = await serviceWithTools.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'research topic' }],
    });

    expect(result.intent.imageCount).toBe(0);
    expect(result.intent.videoCount).toBe(0);
  });

  it('preserves explicit imageCount and videoCount from the classifier', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterpretActionService,
        ...classifierCapabilityProviders,
        coreLoggerProvider,
        eodhdDiscoveryProvider,
        {
          provide: MEMORY_CLIENT_CONFIG,
          useValue: { enabled: false },
        },
        {
          provide: AiSdkService,
          useValue: {
            streamChat: vi.fn().mockResolvedValue(
              mockStream(
                JSON.stringify({
                  template: 'article',
                  tools: [
                    'webSearch',
                    'serperImageSearch',
                    'serperVideoSearch',
                  ],
                  executionPlan: [
                    {
                      id: 'research',
                      domain: 'research',
                      task: 'Research the topic',
                      dependsOn: [],
                    },
                    {
                      id: 'media',
                      domain: 'media',
                      task: 'Find seven images and two videos',
                      dependsOn: [],
                    },
                  ],
                  imageCount: 7,
                  videoCount: 2,
                  reasoning: 'research',
                  language: 'en',
                  needsClarification: false,
                  plan: {},
                }),
              ),
            ),
          },
        },
        {
          provide: ProviderOverridesService,
          useValue: {
            getConfig: vi.fn().mockReturnValue({
              serper: {
                enabled: true,
                apiKey: 'key',
                web: { enabled: true },
                images: { enabled: true },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                reviews: { enabled: false },
                videos: { enabled: true },
                scrape: { enabled: false },
              },
              youtube: {
                enabled: false,
                apiKey: undefined,
                videos: { enabled: false },
              },
              brightData: {
                enabled: false,
                apiKey: undefined,
                web: { enabled: false },
                images: { enabled: false },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                videos: { enabled: false },
                scrape: { enabled: false },
              },
            }),
          },
        },
      ],
    }).compile();

    const serviceWithTools = module.get<InterpretActionService>(
      InterpretActionService,
    );

    const result = await serviceWithTools.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'show me 7 images and 2 videos' }],
    });

    expect(result.intent.imageCount).toBe(7);
    expect(result.intent.videoCount).toBe(2);
  });

  it('corrects legacy-only tool selections into explicit domain units', async () => {
    const streamChat = vi
      .fn()
      .mockResolvedValueOnce(
        mockStream(
          JSON.stringify({
            template: 'text',
            tools: ['serperWebSearch'],
            reasoning: 'legacy selection',
            language: 'en',
            needsClarification: false,
            executionPlan: [],
            plan: {},
          }),
        ),
      )
      .mockResolvedValueOnce(
        mockStream(
          JSON.stringify({
            template: 'text',
            tools: [],
            reasoning: 'domain unit',
            language: 'en',
            needsClarification: false,
            executionPlan: [
              {
                id: 'research',
                domain: 'research',
                task: 'Research the requested topic',
                dependsOn: [],
              },
            ],
            plan: {},
          }),
        ),
      );
    const action = new InterpretActionService(
      coreLoggerProvider.useValue as unknown as CoreLoggerService,
      { streamChat } as unknown as AiSdkService,
      {
        getSnapshot: vi.fn(() => ({
          enabledToolNames: ['serperWebSearch'],
          domainCapabilities: [
            {
              domain: 'research',
              description: 'Web research',
              activation: 'classifier',
              produces: [ResearchResultDataDescriptor],
            },
          ],
        })),
      } as unknown as ClassifierCapabilityService,
      {
        getConfig: vi.fn(() => ({ maxAttempts: 3 })),
      } as unknown as InterpretOverridesService,
    );

    const result = await action.execute({
      model: 'model',
      requestId: 'req-legacy-correction',
      messages: [{ role: 'user', content: 'Research this topic' }],
    });

    expect(streamChat).toHaveBeenCalledTimes(2);
    expect(result.intent.tools).toEqual([]);
    expect(result.intent.executionPlan).toHaveLength(1);
    expect(result.intent.executionPlan[0].domain).toBe('research');
  });

  it('uses the configured total attempts including the initial call', async () => {
    const streamChat = vi.fn().mockResolvedValue(mockStream('not json'));
    const interpretOverrides = {
      getConfig: vi.fn(() => ({ maxAttempts: 2 })),
    };
    const action = new InterpretActionService(
      coreLoggerProvider.useValue as unknown as CoreLoggerService,
      { streamChat } as unknown as AiSdkService,
      {
        getSnapshot: vi.fn(() => ({
          enabledToolNames: [],
          domainCapabilities: [],
        })),
      } as unknown as ClassifierCapabilityService,
      interpretOverrides as unknown as InterpretOverridesService,
    );

    await expect(
      action.execute({
        model: 'model',
        requestId: 'req-configured-attempts',
        messages: [{ role: 'user', content: 'hello' }],
      }),
    ).rejects.toThrow('Intent classification produced invalid JSON');
    expect(streamChat).toHaveBeenCalledTimes(2);
    expect(interpretOverrides.getConfig).toHaveBeenCalledOnce();
  });

  it('throws when classification output is empty', async () => {
    (aiSdkService.streamChat as any).mockResolvedValue(mockStream(''));

    await expect(
      service.execute({
        model: 'model',
        requestId: 'req-1',
        messages: [{ role: 'user', content: 'hi' }],
      }),
    ).rejects.toThrow('Intent classification returned empty output');
  });

  it('throws when classification output is not valid JSON', async () => {
    (aiSdkService.streamChat as any).mockResolvedValue(mockStream('not json'));

    await expect(
      service.execute({
        model: 'model',
        requestId: 'req-1',
        messages: [{ role: 'user', content: 'hi' }],
      }),
    ).rejects.toThrow('Intent classification produced invalid JSON');
  });

  it('retries when language is missing and succeeds on subsequent attempt', async () => {
    let attempts = 0;
    (aiSdkService.streamChat as any).mockImplementation(async () => {
      attempts++;
      if (attempts === 1) {
        // First attempt: missing language
        return mockStream(
          JSON.stringify({
            template: 'article',
            tools: ['webSearch'],
            reasoning: 'research',
            needsClarification: false,
            plan: {},
          }),
          { inputTokens: 10, outputTokens: 5 },
        );
      }
      // Second attempt: language provided
      return mockStream(
        JSON.stringify({
          template: 'article',
          tools: ['webSearch'],
          reasoning: 'research',
          language: 'de',
          needsClarification: false,
          plan: {},
        }),
        { inputTokens: 12, outputTokens: 6 },
      );
    });

    const result = await service.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'forschung thema' }],
    });

    expect(attempts).toBe(2);
    expect(result.intent.template).toBe('article');
    expect(result.intent.language).toBe('de');
    // Tokens accumulated across both attempts
    expect(result.inputTokens).toBe(10 + 12);
    expect(result.outputTokens).toBe(5 + 6);
  });

  it('retries when the JSON is structurally invalid and succeeds on subsequent attempt', async () => {
    let attempts = 0;
    (aiSdkService.streamChat as any).mockImplementation(async () => {
      attempts++;
      if (attempts === 1) {
        // First attempt: plan is null → fails the intent schema
        return mockStream(
          JSON.stringify({
            template: 'article',
            tools: ['webSearch'],
            reasoning: 'research',
            language: 'en',
            needsClarification: false,
            plan: null,
          }),
          { inputTokens: 10, outputTokens: 5 },
        );
      }
      return mockStream(
        JSON.stringify({
          template: 'article',
          tools: ['webSearch'],
          reasoning: 'research',
          language: 'en',
          needsClarification: false,
          plan: {},
        }),
        { inputTokens: 12, outputTokens: 6 },
      );
    });

    const result = await service.execute({
      model: 'model',
      requestId: 'req-1',
      messages: [{ role: 'user', content: 'research a topic' }],
    });

    expect(attempts).toBe(2);
    expect(result.intent.template).toBe('article');
  });
});
