import type { InputMessage } from '@triplef/ai-sdk';
import { describe, expect, it } from 'vitest';

import { buildObsidianCurationMessages } from './build-obsidian-curation-messages.helper.js';
import type { BuildObsidianCurationMessagesParams } from './build-obsidian-curation-messages.helper.types.js';

function makeParams(
  overrides: Partial<BuildObsidianCurationMessagesParams> = {},
): BuildObsidianCurationMessagesParams {
  return {
    messages: [{ role: 'user', content: 'Document the design' }],
    task: 'Document the design',
    inputs: [],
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
    const result = buildObsidianCurationMessages(makeParams({ messages }));

    expect(result.slice(1, -1)).toEqual(messages);
  });

  it('preserves full history for explicit units even when auto-save is enabled', () => {
    const messages = conversationMessages();
    const result = buildObsidianCurationMessages(
      makeParams({ messages, autoSave: true }),
    );

    expect(result.slice(1, -1)).toEqual(messages);
  });

  it('includes autonomy, note placement, and typed producer input context', () => {
    const result = buildObsidianCurationMessages(
      makeParams({
        autoSave: true,
        workingNotePath: 'tripleF/Design.md',
        defaultFolder: 'tripleF',
        conversationId: 'conversation-123',
        conversationFolder: 'tripleF/Design - conversation-123',
        inputs: [
          {
            dataType: 'research.result',
            schemaVersion: 1,
            producerUnitId: 'research-1',
            producerDomain: 'research',
            outputRef: 'request-1/research-1/research.result',
            eventId: 'research-event',
            data: { summary: 'Research evidence' },
          },
        ],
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
