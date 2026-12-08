import type { InputMessage } from '@triplef/ai-sdk';
import { describe, expect, it } from 'vitest';

import type { CognitionContextResult } from '../../../domains/memory/cognition-context.service.types.js';
import type { SourceContextResult } from '../../../services/sanitize/source-context.service.types.js';

import { buildFinalMessagesForSanitize } from './build-final-messages.helper.js';
import type { BuildFinalMessagesParams } from './build-final-messages.helper.types.js';
import type { FinalMessagesContext } from './final-message-context.model.js';

interface ToolContextView {
  availableImages: unknown[];
  availableVideos: unknown[];
  references: unknown[];
  imageTargetCount: number;
  videoTargetCount: number;
  mediaInstructions: string[];
}

function createSources(
  overrides: Partial<SourceContextResult> = {},
): SourceContextResult {
  return {
    images: [],
    videos: [],
    articles: [],
    references: [],
    shopOffers: [],
    reviews: [],
    places: [],
    internationalArticles: [],
    internationalVideos: [],
    ...overrides,
  };
}

function createCognition(
  overrides: Partial<CognitionContextResult> = {},
): CognitionContextResult {
  return {
    insights: [],
    convictions: [],
    episodes: [],
    clusters: [],
    ...overrides,
  };
}

function buildMessages(
  overrides: Partial<BuildFinalMessagesParams> = {},
): InputMessage[] {
  return buildFinalMessagesForSanitize({
    ctx: { request: { messages: [] } },
    buffers: [],
    toolResults: [],
    sources: createSources(),
    cognition: createCognition(),
    ...overrides,
  });
}

function tags(messages: InputMessage[]): string[] {
  return messages.map(
    (message) => String(message.content).match(/^\[[^\]]+\]/)?.[0] ?? '',
  );
}

function contextWithMessages(
  overrides: Partial<FinalMessagesContext> = {},
): FinalMessagesContext {
  return {
    request: {
      messages: [
        { role: 'system', content: 'base system' },
        { role: 'user', content: 'hello' },
      ],
    },
    outputs: { intent: { template: 'article' } },
    ...overrides,
  };
}

function parseToolContext(messages: InputMessage[]): ToolContextView {
  const message = messages.find((entry) =>
    String(entry.content).includes('[TOOL CONTEXT — DO NOT OUTPUT]'),
  );
  return JSON.parse(
    String(message?.content).replace('[TOOL CONTEXT — DO NOT OUTPUT]\n', ''),
  ) as ToolContextView;
}

describe('buildFinalMessagesForSanitize cognition context', () => {
  it('renders no cognition blocks when the cognition space is empty', () => {
    expect(buildMessages()).toHaveLength(0);
  });

  it('renders every populated cognition lane in order', () => {
    const messages = buildMessages({
      cognition: createCognition({
        persona: 'You are F.',
        corrections: 'Never use emojis.',
        profile: '{"likes":["cars"]}',
        insights: ['likes vintage cars'],
        convictions: ['the user collects cars'],
        episodes: ['discussed engine swaps'],
        clusters: ['cars cluster overview'],
      }),
    });

    expect(tags(messages)).toEqual([
      '[YOUR IDENTITY — WHO YOU ARE TO THIS USER]',
      '[YOUR LEARNED RULES — CORRECTIONS THE USER TAUGHT YOU]',
      '[YOUR PROFILE OF THIS USER — YOUR DERIVED UNDERSTANDING; INFORMS, NEVER QUOTES]',
      '[RELEVANT PRIVATE COGNITION — DERIVED, NEVER VERBATIM]',
      '[YOUR CONVICTIONS — SYNTHESIZED, HOLD LOOSELY]',
      '[RECENT CONVERSATIONS — YOUR SHORT-TERM MEMORY OF PAST TURNS]',
      "[TOPIC CONTEXT — CLUSTERS OF THIS USER'S MEMORY]",
    ]);
    expect(messages.every((message) => message.role === 'system')).toBe(true);
  });

  it('renders the profile content without quoting it verbatim', () => {
    const messages = buildMessages({
      cognition: createCognition({ profile: '{"likes":["cars"]}' }),
    });

    expect(messages).toHaveLength(1);
    expect(String(messages[0].content)).toContain('{"likes":["cars"]}');
    expect(String(messages[0].content)).toContain('NEVER QUOTES');
  });

  it('renders only the populated lanes', () => {
    const messages = buildMessages({
      cognition: createCognition({ persona: 'You are F.' }),
    });

    expect(tags(messages)).toEqual([
      '[YOUR IDENTITY — WHO YOU ARE TO THIS USER]',
    ]);
    expect(String(messages[0].content)).toContain('You are F.');
  });

  it('skips blank-string lanes', () => {
    const messages = buildMessages({
      cognition: createCognition({ persona: '   ', insights: ['x'] }),
    });

    expect(tags(messages)).toEqual([
      '[RELEVANT PRIVATE COGNITION — DERIVED, NEVER VERBATIM]',
    ]);
  });
});

describe('buildFinalMessagesForSanitize encyclopedia passages', () => {
  it('renders no encyclopedia blocks when there are no passages', () => {
    expect(buildMessages({ sources: createSources() })).toHaveLength(0);
  });

  it('renders verbatim content passages and result snippets separately', () => {
    const messages = buildMessages({
      sources: createSources({
        encyclopediaPassages: [
          {
            url: 'https://example.com/page',
            title: 'Page',
            content: 'Full passage text',
            sourceType: 'content',
          },
          {
            url: 'https://example.com/result',
            title: 'Result',
            content: 'Snippet text',
            sourceType: 'result',
          },
        ],
      }),
    });

    expect(messages).toHaveLength(2);
    expect(String(messages[0].content)).toContain(
      '[RELEVANT KNOWLEDGE — PREVIOUSLY FETCHED SOURCES]',
    );
    expect(String(messages[0].content)).toContain('Full passage text');
    expect(String(messages[1].content)).toContain(
      '[RELEVANT KNOWLEDGE — PREVIOUSLY SEEN SOURCES]',
    );
    expect(String(messages[1].content)).toContain('Snippet text');
  });

  it('renders passages without a title or url gracefully', () => {
    const messages = buildMessages({
      sources: createSources({
        encyclopediaPassages: [{ content: 'Bare passage' }],
      }),
    });

    expect(String(messages[0].content)).toContain('Bare passage');
    expect(String(messages[0].content)).toContain('no url');
  });
});

describe('buildFinalMessagesForSanitize message assembly', () => {
  it('attaches buffers to the last user message', () => {
    const messages = buildMessages({
      ctx: contextWithMessages(),
      buffers: [Buffer.from('img')],
    });

    const user = messages.find((message) => message.role === 'user');
    expect(user?.images).toEqual([Buffer.from('img')]);
    expect(user?.content).toBe('hello');
  });

  it('appends a user message with images when no user message exists', () => {
    const messages = buildMessages({
      ctx: {
        request: { messages: [{ role: 'system', content: 'base' }] },
        outputs: { intent: { template: 'article' } },
      },
      buffers: [Buffer.from('img')],
    });

    const user = messages.find((message) => message.role === 'user');
    expect(user?.images).toEqual([Buffer.from('img')]);
    expect(user?.content).toBe('');
  });

  it('returns context system messages plus conversation when there are no tool results', () => {
    const messages = buildMessages({ ctx: contextWithMessages() });

    expect(messages).toHaveLength(2);
    expect(messages[0].content).toBe('base system');
    expect(messages[1].content).toBe('hello');
  });

  it('keeps redacted Obsidian outcomes visible when research references are selected', () => {
    const messages = buildMessages({
      ctx: contextWithMessages(),
      toolResults: [
        {
          toolName: 'obsidianCreateNote',
          result: {
            ok: true,
            created: true,
            path: 'tripleF/Plan.md',
            version: 'private-revision',
            content: 'private note body',
          },
        },
        {
          toolName: 'obsidianUpdateNote',
          result: {
            ok: false,
            code: 'revision_conflict',
            path: 'tripleF/Other.md',
            message: 'internal request detail',
            status: 412,
          },
        },
      ],
      sources: createSources({
        referencesSelection: { considered: 4, selected: 1 },
      }),
    });

    const outcome = messages.find((message) =>
      String(message.content).includes('[OBSIDIAN OPERATION RESULTS'),
    );
    const content = String(outcome?.content);
    expect(content).toContain('tripleF/Plan.md');
    expect(content).toContain('"created":true');
    expect(content).toContain('tripleF/Other.md');
    expect(content).toContain('"code":"revision_conflict"');
    expect(content).not.toContain('private-revision');
    expect(content).not.toContain('private note body');
    expect(content).not.toContain('internal request detail');
  });

  it('builds a tool context message with media instructions and deduped images', () => {
    const messages = buildMessages({
      ctx: contextWithMessages(),
      toolResults: [{ toolName: 'webSearch', result: {} }],
      sources: createSources({
        images: [
          { imageUrl: 'https://img.com/a.jpg' },
          { imageUrl: 'https://img.com/a.jpg' },
          { imageUrl: 'https://img.com/b.jpg' },
        ],
        videos: [{ videoUrl: 'https://youtu.be/dQw4w9WgXcQ' }],
        articles: [
          { title: 'Article', url: 'https://example.com', snippet: 's' },
        ],
      }),
    });

    const parsed = parseToolContext(messages);
    expect(parsed.availableImages).toHaveLength(2);
    expect(parsed.availableVideos).toHaveLength(1);
    expect(parsed.imageTargetCount).toBe(6);
    expect(parsed.videoTargetCount).toBe(6);
    expect(parsed.mediaInstructions.length).toBeGreaterThan(0);
  });

  it('honors explicit image/video counts from the intent', () => {
    const parsed = parseToolContext(
      buildMessages({
        ctx: contextWithMessages({
          outputs: {
            intent: { template: 'article', imageCount: 3, videoCount: 2 },
          },
        }),
        toolResults: [{ toolName: 'webSearch', result: {} }],
        sources: createSources({
          images: [{ imageUrl: 'https://img.com/a.jpg' }],
          videos: [{ videoUrl: 'https://youtu.be/dQw4w9WgXcQ' }],
        }),
      }),
    );

    expect(parsed.imageTargetCount).toBe(3);
    expect(parsed.videoTargetCount).toBe(2);
  });

  it('adds the references selection line when references exist', () => {
    const parsed = parseToolContext(
      buildMessages({
        ctx: contextWithMessages(),
        toolResults: [{ toolName: 'fetch', result: {} }],
        sources: createSources({
          references: [{ url: 'https://example.com', content: 'ref text' }],
          referencesSelection: { considered: 10, selected: 3 },
        }),
      }),
    );

    expect(parsed.references).toHaveLength(1);
    expect(parsed.mediaInstructions.join(' ')).toContain(
      'selected from 10 fetched passages',
    );
  });

  it('uses the raw-references line when no selection is provided', () => {
    const parsed = parseToolContext(
      buildMessages({
        ctx: contextWithMessages(),
        toolResults: [{ toolName: 'fetch', result: {} }],
        sources: createSources({
          references: [{ url: 'https://example.com', content: 'ref text' }],
        }),
      }),
    );

    expect(parsed.mediaInstructions.join(' ')).toContain(
      'raw non-search tool results',
    );
  });

  it('renders imagelist-specific media instructions', () => {
    const parsed = parseToolContext(
      buildMessages({
        ctx: contextWithMessages({
          outputs: { intent: { template: 'imagelist' } },
        }),
        toolResults: [{ toolName: 'imageSearch', result: {} }],
        sources: createSources({
          images: [{ imageUrl: 'https://img.com/a.jpg' }],
        }),
      }),
    );

    expect(parsed.mediaInstructions.join(' ')).toContain('NO hero image');
  });

  it('renders shoplist-specific media instructions', () => {
    const parsed = parseToolContext(
      buildMessages({
        ctx: contextWithMessages({
          outputs: { intent: { template: 'shoplist' } },
        }),
        toolResults: [{ toolName: 'shopSearch', result: {} }],
        sources: createSources({
          images: [{ imageUrl: 'https://img.com/a.jpg' }],
        }),
      }),
    );

    expect(parsed.mediaInstructions.join(' ')).toContain('shopOffers');
  });

  it('renders product-specific hero instructions', () => {
    const parsed = parseToolContext(
      buildMessages({
        ctx: contextWithMessages({
          outputs: { intent: { template: 'product' } },
        }),
        toolResults: [{ toolName: 'shopSearch', result: {} }],
        sources: createSources({
          images: [{ imageUrl: 'https://img.com/a.jpg' }],
        }),
      }),
    );

    expect(parsed.mediaInstructions.join(' ')).toContain('NO hero video');
  });
});
