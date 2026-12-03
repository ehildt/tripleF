import type { ToolResult } from '@triplef/ai-sdk';
import { describe, expect, it } from 'vitest';

import { resolveObsidianConversationFolder } from './resolve-obsidian-conversation-folder.helper.js';
import type { ResolveObsidianConversationFolderOptions } from './resolve-obsidian-conversation-folder.helper.types.js';

const folder = 'tripleF/Space Roguelike - conversation-123';

function createOptions(
  overrides: Partial<ResolveObsidianConversationFolderOptions> = {},
): ResolveObsidianConversationFolderOptions {
  return {
    toolResults: [
      {
        toolName: 'obsidianCreateNote',
        result: { created: true, conversationFolder: folder },
      },
    ],
    defaultFolder: 'tripleF',
    conversationId: 'conversation-123',
    ...overrides,
  };
}

describe('resolveObsidianConversationFolder', () => {
  it('adopts the first confirmed, fully suffixed conversation root', () => {
    expect(resolveObsidianConversationFolder(createOptions())).toBe(folder);
  });

  it('rebinds a marked root confirmed by an idempotent create collision', () => {
    const toolResults = [
      {
        toolName: 'obsidianCreateNote',
        result: {
          ok: false,
          code: 'already_exists',
          conversationFolder: folder,
        },
      },
    ] as ToolResult[];
    expect(
      resolveObsidianConversationFolder(createOptions({ toolResults })),
    ).toBe(folder);
  });

  it('never replaces an existing folder binding', () => {
    expect(
      resolveObsidianConversationFolder(
        createOptions({ currentFolder: 'tripleF/Existing - conversation-123' }),
      ),
    ).toBeUndefined();
  });

  it('requires a conversation id and marked root metadata', () => {
    expect(
      resolveObsidianConversationFolder(
        createOptions({ conversationId: undefined }),
      ),
    ).toBeUndefined();
    expect(
      resolveObsidianConversationFolder(
        createOptions({
          toolResults: [
            {
              toolName: 'obsidianCreateNote',
              result: { created: true, path: `${folder}/Note.md` },
            },
          ],
        }),
      ),
    ).toBeUndefined();
  });

  it.each([
    'outside/Space Roguelike - conversation-123',
    'tripleF/Space Roguelike - another-conversation',
    'tripleF/Space Roguelike - conversation-123/Combat',
    'tripleF/ - conversation-123',
  ])('rejects an invalid conversation folder %s', (conversationFolder) => {
    const toolResults = [
      {
        toolName: 'obsidianCreateNote',
        result: { created: true, conversationFolder },
      },
    ] as ToolResult[];
    expect(
      resolveObsidianConversationFolder(createOptions({ toolResults })),
    ).toBeUndefined();
  });
});
