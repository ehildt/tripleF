import type { IntentResult } from '@triplef/agent/schemas';
import type { InputMessage } from '@triplef/ai-sdk';
import { describe, expect, it } from 'vitest';

import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';

import { buildExecuteMessages } from './build-execute-messages.helper.js';

function makeIntent(overrides: Partial<IntentResult> = {}): IntentResult {
  return {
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
    plan: {},
    ...overrides,
    executionPlan: overrides.executionPlan ?? [],
  };
}

function makeContext(messages: InputMessage[], intent?: IntentResult) {
  return {
    request: { messages },
    outputs: {
      intent,
      toolResults: [],
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
    },
  };
}

function makeMeta(name: string): FastifyMultipartMeta {
  return {
    name,
    type: 'image/png',
    hash: 'image-hash',
    size: 5,
  };
}

describe('buildExecuteMessages', () => {
  it('builds a tool prompt with the base system message and full short history', () => {
    const result = buildExecuteMessages(
      makeContext(
        [
          { role: 'system', content: 'Base instructions' },
          { role: 'user', content: 'Find current information' },
        ],
        makeIntent({
          template: 'article',
          tools: ['webFetch'],
        }),
      ),
      [],
      [],
      [],
    );

    expect(result.messages[0]).toMatchObject({
      role: 'system',
      content: expect.stringContaining('Base instructions'),
    });
    expect(result.messages.at(-1)).toMatchObject({
      role: 'user',
      content: 'Find current information',
    });
    expect(result.historySelection).toEqual({
      mode: 'full',
      keptCount: 1,
      droppedCount: 0,
    });
  });

  it('uses the supplied intent and attaches buffers to the latest user message', () => {
    const buffers = [Buffer.from('image')];
    const result = buildExecuteMessages(
      makeContext(
        [{ role: 'user', content: 'Describe this image' }],
        makeIntent({
          template: 'describe',
          contextSummary: 'Original summary',
        }),
      ),
      buffers,
      [makeMeta('photo.png')],
      [],
      makeIntent({
        template: 'describe',
        contextSummary: 'Override summary',
      }),
    );

    expect(result.messages[0]).toMatchObject({
      role: 'system',
      content: expect.stringContaining('Override summary'),
    });
    expect(result.messages[0]).not.toMatchObject({
      content: expect.stringContaining('Original summary'),
    });
    expect(result.messages[0]).toMatchObject({
      content: expect.stringContaining('photo.png'),
    });
    expect(result.messages.at(-1)).toMatchObject({
      role: 'user',
      images: buffers,
    });
  });

  it('adds a user message when the selected history has no user turn', () => {
    const buffers = [Buffer.from('image')];
    const result = buildExecuteMessages(
      makeContext([{ role: 'assistant', content: 'Earlier answer' }]),
      buffers,
      [makeMeta('photo.png')],
      [],
    );

    expect(result.messages.at(-1)).toMatchObject({
      role: 'user',
      content: '',
      images: buffers,
    });
  });
});
