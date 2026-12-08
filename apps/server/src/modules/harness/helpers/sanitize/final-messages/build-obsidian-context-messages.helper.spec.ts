import { describe, expect, it } from 'vitest';

import { buildObsidianContextMessages } from './build-obsidian-context-messages.helper.js';

describe('buildObsidianContextMessages', () => {
  it('renders only redacted operation summaries', () => {
    const messages = buildObsidianContextMessages({
      toolResults: [
        {
          toolName: 'obsidianCreateNote',
          result: {
            ok: true,
            created: true,
            path: 'tripleF/Plan.md',
            content: 'private body',
          },
        },
        { toolName: 'serperWebSearch', result: { private: true } },
      ],
    });

    expect(messages).toHaveLength(1);
    expect(String(messages[0].content)).toContain('tripleF/Plan.md');
    expect(String(messages[0].content)).not.toContain('private body');
    expect(String(messages[0].content)).not.toContain('serperWebSearch');
  });

  it('renders target clarification as untrusted JSON data', () => {
    const messages = buildObsidianContextMessages({
      toolResults: [],
      clarification: 'Which note?',
    });

    expect(messages).toHaveLength(1);
    expect(String(messages[0].content)).toContain('"Which note?"');
  });
});
