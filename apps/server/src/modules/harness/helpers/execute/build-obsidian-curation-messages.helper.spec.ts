import type { IntentResult } from '@triplef/agent/schemas';
import type { InputMessage, ToolResult } from '@triplef/ai-sdk';
import { describe, expect, it } from 'vitest';

import { buildObsidianCurationMessages } from './build-obsidian-curation-messages.helper.js';
import type { BuildObsidianCurationMessagesParams } from './build-obsidian-curation-messages.helper.types.js';

function makeIntent(overrides: Partial<IntentResult> = {}): IntentResult {
  return {
    template: 'article',
    prompt: 'Document the design',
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

function makeParams(
  overrides: Partial<BuildObsidianCurationMessagesParams> = {},
): BuildObsidianCurationMessagesParams {
  return {
    messages: [{ role: 'user', content: 'Document the design' }],
    intent: makeIntent(),
    toolResults: [],
    autoSave: false,
    defaultFolder: 'tripleF',
    ...overrides,
  };
}

function conversationMessages(): InputMessage[] {
  return Array.from({ length: 8 }, (_, index) => ({
    role: index % 2 === 0 ? 'user' : 'assistant',
    content: `Message ${index}`,
  }));
}

describe('buildObsidianCurationMessages', () => {
  it('preserves full history for an explicit Obsidian operation', () => {
    const messages = conversationMessages();
    const result = buildObsidianCurationMessages(
      makeParams({
        messages,
        intent: makeIntent({
          tools: ['obsidianUpdateNote'],
        }),
      }),
    );

    expect(result.slice(1, -1)).toEqual(messages);
  });

  it('uses derived history for autonomous curation without an explicit operation', () => {
    const messages = conversationMessages();
    const result = buildObsidianCurationMessages(
      makeParams({ messages, autoSave: true }),
    );

    expect(result.slice(1, -1)).toEqual([messages[6]]);
  });

  it('includes autonomy, note placement, and research context', () => {
    const toolResults = [
      { toolName: 'webFetch', result: { content: 'Research evidence' } },
    ] as ToolResult[];
    const result = buildObsidianCurationMessages(
      makeParams({
        autoSave: true,
        workingNotePath: 'tripleF/Design.md',
        defaultFolder: 'tripleF',
        conversationId: 'conversation-123',
        conversationFolder: 'tripleF/Design - conversation-123',
        toolResults,
      }),
    );

    expect(result[0]).toMatchObject({
      content: expect.stringContaining('AUTONOMOUS PERMISSION'),
    });
    expect(result[0]).toMatchObject({
      content: expect.stringContaining('tripleF/Design.md'),
    });
    expect(result[0]).toMatchObject({
      content: expect.stringContaining(
        'The established conversation folder is "tripleF/Design - conversation-123"',
      ),
    });
    expect(result.at(-1)).toMatchObject({
      role: 'system',
      content: expect.stringContaining('Research evidence'),
    });
  });
});
